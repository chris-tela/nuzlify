"""Build the Pokémon Run & Bun dataset from the hack's official documentation.

Inputs (cached in ../source, downloaded from the Run & Bun Drive folder):
  pokemon_locations.xlsx        "Pokémon Locations" sheet: wild tables in walkthrough order
  trainer_battles.xlsx          "Trainer Battles" sheet (2025-04): every trainer, one tab per split
  trainer_battles.txt           older text dump; only the first rival fight (Route 103), which the sheet omits
  learnsets_evos_abilities.txt  level-up learnsets, for trainers the docs list without moves
  calc/calc_gen8_sets.json      SETDEX_SS of the Run & Bun damage calc (github.com/ForwardFeed/runbuncalc);
                                only used for per-stat IV overrides (trainer IVs are 31 unless it says otherwise)

Outputs (../locations, ../trainers):
  locations_ordered.json, location_encounters.json, trainers.json, gyms.json

Usage (repo root):
    python src/data/rom_hacks/pokemon_run_and_bun/parsers/parse_sources.py
"""
from __future__ import annotations

import datetime
import json
import re
import sys
from pathlib import Path

import openpyxl

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rnb_common import (  # noqa: E402
    ENCOUNTER_AREAS, GAME_SLUG, LOCATIONS_DIR, LOCATIONS_ORDERED, REGION_NAME, SOURCE_DIR, STARTERS,
    TRAINER_LOCATION_KEYS, TRAINERS_DIR, UNDERWATER_AREAS, load_meta, location_list_names, species_slug, title_case,
)

# ---------------------------------------------------------------------------
# Encounters
# ---------------------------------------------------------------------------
# Row blocks of the "Encounter Tables" tab (0-based rows): rate in column B, then
# a (level, species) column pair per location. Old and Good Rod were removed from
# the hack; its single fishing table is the Super Rod's.
ENCOUNTER_BLOCKS = {
    "walk": range(2, 14),
    "super-rod": range(15, 25),
    "surf": range(26, 31),
    "rock-smash": range(32, 37),
}
OTHER_ROWS = (38, 39)
OTHER_PREFIXES = {"static": ("static", "static"), "gift": ("gift", "gift")}


def parse_levels(value) -> tuple[int, int] | None:
    """A level cell: 20, '20', '5-20', or a d-m date Excel made out of '2-3'."""
    if value is None or value == "":
        return None
    if isinstance(value, datetime.datetime):  # number_format "d-m": 2 March is "2-3"
        lo, hi = sorted((value.day, value.month))
        return lo, hi
    if isinstance(value, (int, float)):
        return int(value), int(value)
    nums = [int(n) for n in re.findall(r"\d+", str(value))]
    if not nums:
        return None
    return min(nums), max(nums)


def parse_rate(value) -> int:
    if isinstance(value, str):
        return int(round(float(value.strip().rstrip("%"))))
    return int(round(float(value) * 100))


class RouteBuilder:
    """Collects (species, method) rows for one route, merging repeated slots."""

    def __init__(self, name: str, derives_from: str):
        self.name, self.derives_from = name, derives_from
        self.species: dict[str, dict] = {}

    def add(self, species: str, levels: tuple[int, int] | None, method: str, rate: int,
            special: bool = False, condition: str | None = None) -> None:
        entry = self.species.setdefault(species, {"min": None, "max": None, "methods": {}})
        if levels:
            lo, hi = levels
            entry["min"] = lo if entry["min"] is None else min(entry["min"], lo)
            entry["max"] = hi if entry["max"] is None else max(entry["max"], hi)
        key = (method, special, condition)
        entry["methods"][key] = entry["methods"].get(key, 0) + rate

    def to_json(self, order: int) -> dict:
        data = []
        for species, e in self.species.items():
            methods = [
                {"method": m, "rates": {"default": min(rate, 100)}, "special": special, "special_condition": cond}
                for (m, special, cond), rate in e["methods"].items()
            ]
            data.append([
                {"name": species}, {"min_level": e["min"] or 0}, {"max_level": e["max"] or 0},
                {"game_name": GAME_SLUG}, {"region_name": REGION_NAME}, methods,
            ])
        return {"name": self.name, "derives_from": self.derives_from, "order": order, "data": data}


def route_for(builders: dict[str, RouteBuilder], header: str) -> RouteBuilder:
    name, parent = ENCOUNTER_AREAS.get(header, (header.lower(), ""))
    if name not in builders:
        builders[name] = RouteBuilder(name, parent)
    return builders[name]


def parse_encounters() -> list[dict]:
    wb = openpyxl.load_workbook(SOURCE_DIR / "pokemon_locations.xlsx", data_only=True)
    builders: dict[str, RouteBuilder] = {}

    rows = list(wb["Encounter Tables"].iter_rows(values_only=True))
    for col, header in enumerate(rows[0]):
        if not header:
            continue
        route = route_for(builders, str(header).strip())
        for method, block in ENCOUNTER_BLOCKS.items():
            for r in block:
                species = rows[r][col + 1]
                if not species or not str(species).strip():
                    continue
                route.add(species_slug(str(species)), parse_levels(rows[r][col]), method, parse_rate(rows[r][1]))
        for r in OTHER_ROWS:  # "Static Kecleon", "Gift Castform"
            text = rows[r][col + 1]
            if not text:
                continue
            kind, _, species = str(text).strip().partition(" ")
            method, condition = OTHER_PREFIXES[kind.lower()]
            route.add(species_slug(species), parse_levels(rows[r][col]), method, 100, True, condition)

    under = list(wb["Underwater Encounter Tables"].iter_rows(values_only=True))
    for col, header in enumerate(under[0]):
        if not header:
            continue
        name, parent = UNDERWATER_AREAS[str(header).strip()]
        route = builders.setdefault(name, RouteBuilder(name, parent))
        for r in range(2, len(under)):
            species = under[r][col + 1]
            if species:
                route.add(species_slug(str(species)), parse_levels(under[r][col]), "dive", parse_rate(under[r][1]))

    add_special_encounters(wb, builders)

    # Every route must hang off a location the tracker lists.
    listed = set(location_list_names())
    out = []
    for i, b in enumerate(builders.values()):
        top = b.derives_from or b.name
        if top not in listed:
            raise SystemExit(f"encounter area {b.name!r} has no location list entry ({top!r})")
        out.append(b.to_json(i))
    return out


# Gifts, trades and the Game Corner from the "Other" / "Game Corner" tabs. Levels
# the docs do not give stay 0 (the app then shows no level).
TRADES = [  # (location, species offered); the sheet lists the wanted Pokémon too
    ("rustboro city", ["Growlithe-H", "Arcanine-H"]),
    ("fortree city", ["Weezing-G"]),
    ("pacifidlog town", ["Zorua-H", "Zoroark-H"]),
]


def add_special_encounters(wb, builders: dict[str, RouteBuilder]) -> None:
    other = [r for r in wb["Other"].iter_rows(values_only=True)]
    trade_locations = {str(r[1]).strip() for r in other if r[1] and r[2]}
    for loc, offered in TRADES:
        assert title_case(loc) in trade_locations, f"trade at {loc} is no longer in the Other tab"
        route = builders.setdefault(loc, RouteBuilder(loc, ""))
        for sp in offered:
            route.add(species_slug(sp), None, "npc-trade", 100, True, "trade")

    # Lavaridge Town: "Egg with a random Hoenn starter".
    egg = builders.setdefault("lavaridge town", RouteBuilder("lavaridge town", ""))
    assert any(r[0] == "Lavaridge Town" and "Hoenn starter" in str(r[1]) for r in other), "Lavaridge egg row moved"
    for sp in STARTERS:
        egg.add(sp, (1, 1), "gift-egg", 33, True, "egg (random)")

    # Game Corner prize per badge; one random Pokémon from each badge's set.
    gc = builders.setdefault("mauville city", RouteBuilder("mauville city", ""))
    for row in wb["Game Corner"].iter_rows(values_only=True):
        badge, prize = row[0], row[1]
        if not badge or not prize or "Badge" not in str(badge):
            continue
        names = [n.strip(" .") for n in re.split(r",|\bor\b", str(prize)) if n.strip(" .")]
        for sp in names:
            gc.add(species_slug(sp), None, "gift", round(100 / len(names)), True, f"game corner ({badge})")


# ---------------------------------------------------------------------------
# Learnsets (default movesets)
# ---------------------------------------------------------------------------
def load_learnsets() -> dict[str, list[tuple[int, str]]]:
    out: dict[str, list[tuple[int, str]]] = {}
    current = None
    for line in (SOURCE_DIR / "learnsets_evos_abilities.txt").read_text(encoding="utf-8").splitlines():
        m = re.match(r"Lv\.\s*(\d+)\s+(.+)$", line)
        if m and current:
            out[current].append((int(m.group(1)), m.group(2).strip()))
        elif line.strip() and not re.match(r"(Ability|Hidden Ability|Evolves|Stat changes)\b", line):
            current = learnset_header_slug(line.strip())
            out[current] = []
    return out


def learnset_header_slug(header: str) -> str:
    """Learnset headers join the form onto the species: GolemAlolan, LycanrocMidnight,
    UrshifuRapidStrikeStyle, NidoranF. Split them before slugging."""
    spaced = re.sub(r"(?<=[a-z])(?=[A-Z])", "-", header)
    spaced = re.sub(r"-Style$", "", spaced)
    return species_slug(spaced)


def default_moveset(learnsets: dict, slug: str, level: int) -> list[str]:
    """Engine default: the last four distinct level-up moves learned at or below the level."""
    learnset = learnsets.get(slug) or learnsets.get(slug.split("-")[0]) or []
    moves: list[str] = []
    for lv, move in learnset:
        if lv > level:
            continue
        if move in moves:
            moves.remove(move)
        moves.append(move)
    return moves[-4:]


# ---------------------------------------------------------------------------
# Trainers
# ---------------------------------------------------------------------------
# Short form suffixes the docs use (Meowstic-F, Enamorus-T). Sprites and the damage calc both resolve a
# Pokemon by its displayed name, and only the full form name (meowstic-female) has a sprite.
SHORT_FORM_NAMES = {"Meowstic-F", "Indeedee-F", "Enamorus-T", "Darmanitan-Galar"}


def display_name(raw: str, slug: str) -> str:
    name = raw.replace("’", "'")
    if name in SHORT_FORM_NAMES:
        return "-".join(part.capitalize() for part in slug.split("-"))
    return name


# Docs spellings that differ from the move table (PokeAPI) names.
MOVE_FIXES = {"Vise Grip": "Vice Grip"}
TAG_RE = re.compile(r"\s*\[([^\]]+)\]")
STAT_KEYS = ("hp", "at", "df", "sa", "sd", "sp")
RIVAL_RE = re.compile(r"^Trainer Rival (?P<where>.+?) (?P<ace>Sceptile|Blaziken|Swampert)$")
# Rival teams are listed by the rival's starter line; the rival takes the starter
# strong against the player's (vanilla Emerald rule), so this is the player's pick.
PLAYER_STARTER_FOR_RIVAL = {"sceptile": "mudkip", "treecko": "mudkip",
                            "blaziken": "treecko", "torchic": "treecko",
                            "swampert": "torchic", "mudkip": "torchic"}
# Place names the sheet appends to a trainer's name ("Trainer Chelle Daycare"); the
# location field already says where the fight is.
NAME_SUFFIXES_TO_DROP = (" Daycare", " Weather Institute")
# Sheet headers that shorten a town's name.
DISPLAY_LOCATION = {"Mauville": "Mauville City", "Fallarbor": "Fallarbor Town", "Lilycove": "Lilycove City"}

SPRITE_BY_NAME = {
    "roxanne": "rs_roxanne", "brawly": "rs_brawly", "wattson": "rs_wattson", "flannery": "rs_flannery",
    "norman": "rs_norman", "winona": "rs_winona", "tate": "rs_tate_and_liza", "liza": "rs_tate_and_liza",
    "juan": "rs_juan", "wallace": "rs_wallace", "sidney": "rs_sidney", "phoebe": "rs_phoebe",
    "glacia": "rs_glacia", "drake": "rs_drake", "wally": "rs_wally", "rival": "oras_may",
    "archie": "rs_archie", "maxie": "rs_maxie", "matt": "rs_matt", "shelly": "rs_shelly",
    "tabitha": "rs_tabitha", "courtney": "rs_courtney", "chelle": "oras_battle_girl",
    "winstrate": "rs_cooltrainer_m",
}
SPRITE_BY_CLASS = {
    "youngster": "rs_youngster", "lass": "rs_lass", "bug catcher": "rs_bug_catcher", "bug maniac": "rs_bug_maniac",
    "fisherman": "rs_fisherman", "lady": "rs_lady", "rich boy": "rs_rich_boy", "twins": "rs_twins",
    "sr. and jr.": "rs_sr_and_jr", "sis and bro": "rs_sis_and_bro", "school kid": "rs_school_kid_m",
    "hiker": "rs_hiker", "bird keeper": "rs_bird_keeper", "sailor": "rs_sailor", "tuber": "rs_tuber_m",
    "swimmer": "rs_swimmer_m", "kindler": "rs_kindler", "collector": "rs_collector", "guitarist": "rs_guitarist",
    "psychic": "rs_psychic", "hex maniac": "rs_hex_maniac", "ninja boy": "rs_ninja_boy", "camper": "rs_camper",
    "picnicker": "rs_picnicker", "black belt": "rs_black_belt", "battle girl": "rs_battle_girl",
    "expert": "rs_expert_m", "cool trainer": "rs_cooltrainer_m", "pokémaniac": "rs_pok_maniac",
    "pokéfan": "rs_pok_fan_m", "pokémon breeder": "rs_pok_mon_breeder_m", "pokémon ranger": "rs_pok_mon_ranger_m",
    # the Trainer Battles sheet drops the "Pokémon" from these classes
    "breeder": "rs_pok_mon_breeder_m", "ranger": "rs_pok_mon_ranger_m",
    "triathlete": "rs_triathlete_runner_m", "parasol lady": "rs_parasol_lady", "aroma lady": "rs_aroma_lady",
    "beauty": "rs_beauty", "gentleman": "rs_gentleman", "ruin maniac": "rs_ruin_maniac",
    "dragon tamer": "rs_dragon_tamer", "old couple": "rs_old_couple", "young couple": "rs_young_couple",
    "team magma grunt": "rs_team_magma_grunt_m", "team aqua grunt": "rs_team_aqua_grunt_m",
}


def resolve_sprite(trainer_name: str) -> str:
    lower = trainer_name.lower()
    for key, sprite in SPRITE_BY_NAME.items():
        if re.search(rf"\b{re.escape(key)}\b", lower):
            return f"data/sprites/{sprite}.webp"
    for cls, sprite in sorted(SPRITE_BY_CLASS.items(), key=lambda kv: -len(kv[0])):
        if lower.startswith(cls):
            return f"data/sprites/{sprite}.webp"
    return "data/sprites/rs_youngster.webp"


def split_tags(raw: str) -> tuple[str, list[str]]:
    tags = TAG_RE.findall(raw)
    return TAG_RE.sub("", raw).strip(), tags


def clean_location(raw: str) -> tuple[str, str]:
    """Trainer sheet header -> (display location, location list key)."""
    name, _tags = split_tags(raw)
    key = TRAINER_LOCATION_KEYS.get(name.lower(), name.lower())
    if key not in set(location_list_names()):
        raise SystemExit(f"trainer location {raw!r} -> {key!r} is not in the location list")
    return name, key


def load_calc_ivs() -> dict[tuple[str, str], dict]:
    """(trainer name, species) -> per-stat IV overrides from the damage calc's sets."""
    data = json.loads((SOURCE_DIR / "calc" / "calc_gen8_sets.json").read_text(encoding="utf-8"))
    out = {}
    for species, sets in data.items():
        for trainer, s in sets.items():
            if s.get("ivs"):
                out[(trainer.strip(), species_slug(species))] = s["ivs"]
    return out


def read_trainer_blocks(ws) -> list[dict]:
    """Walk one split tab: location headers, then Name/Pokémon/Level/... blocks."""
    rows = [list(r) for r in ws.iter_rows(values_only=True)]
    cell = lambda r, c: (str(rows[r][c]).strip() if c < len(rows[r]) and rows[r][c] is not None else "")  # noqa: E731
    blocks, location, r = [], None, 0
    while r < len(rows):
        label = cell(r, 0)
        if label == "Name":
            block = {"raw_name": cell(r, 1), "location": location, "mons": []}
            assert cell(r + 1, 0).startswith("Pok"), f"{ws.title} row {r + 2}: expected Pokémon row"
            cols = [c for c in range(1, 7) if cell(r + 2, c)]
            fields = {}
            k = r + 3
            for want in ("Level", "Held Item", "Ability", "Nature"):
                assert cell(k, 0) == want, f"{ws.title} row {k + 1}: expected {want}, got {cell(k, 0)!r}"
                fields[want] = k
                k += 1
            assert cell(k, 0) == "Moves", f"{ws.title} row {k + 1}: expected Moves"
            move_rows = [k, k + 1, k + 2, k + 3]
            for c in cols:
                level = parse_levels(cell(fields["Level"], c))
                block["mons"].append({
                    "name": cell(r + 2, c),
                    "level": level[0] if level else None,
                    "item": cell(fields["Held Item"], c) or None,
                    "ability": cell(fields["Ability"], c) or None,
                    "nature": cell(fields["Nature"], c) or None,
                    "moves": [cell(mr, c) for mr in move_rows if mr < len(rows) and cell(mr, c)],
                })
            blocks.append(block)
            r = k + 4
            continue
        if label == "" and cell(r, 1) and not any(cell(r, c) for c in range(2, 9)):
            location = cell(r, 1)
        r += 1
    return blocks


def first_rival_fights() -> list[dict]:
    """Route 103 rival battle: in the text dump only ("Treecko Lv.5 [Bashful|Overgrow]")."""
    text = (SOURCE_DIR / "trainer_battles.txt").read_text(encoding="utf-8")
    section = text.split("Route 102", 1)[0]
    out = []
    for m in re.finditer(r"Pokemon Trainer May\n(\w+) Lv\.(\d+) \[(\w+)\|([\w ]+)\]", section):
        out.append({"raw_name": "Trainer Rival Route 103 " + m.group(1), "location": "Route 103", "mons": [{
            "name": m.group(1), "level": int(m.group(2)), "item": None, "ability": m.group(4),
            "nature": m.group(3), "moves": [],
        }], "split": "Brawly Split"})
    assert len(out) == 3, "expected three Route 103 rival variants"
    return out


def merge_tag_blocks(blocks: list[dict]) -> list[dict]:
    """Tate and Liza are listed as two blocks of one double battle; fight them as one trainer."""
    out = []
    for b in blocks:
        name, tags = split_tags(b["raw_name"])
        if name == "Leader Liza" and out and split_tags(out[-1]["raw_name"])[0] == "Leader Tate":
            prev = out[-1]
            prev["raw_name"] = "Leader Tate & Liza [Double] [Boss]"
            prev["mons"] += b["mons"]
            continue
        out.append(b)
    return out


def build_trainer(block: dict, order: int, learnsets: dict, calc_ivs: dict, seen: dict[str, int]) -> dict | None:
    name, tags = split_tags(block["raw_name"])
    tags_lower = [t.lower() for t in tags]
    if "tag partner" in tags_lower:  # fights alongside the player
        return None
    display_loc, key = clean_location(block["location"] or "Pokémon League")
    starter_filter, fight_label = None, None
    m = RIVAL_RE.match(name) or re.match(r"^Trainer Rival (?P<where>Route 103) (?P<ace>Treecko|Torchic|Mudkip)$", name)
    if m:
        starter_filter = PLAYER_STARTER_FOR_RIVAL[m.group("ace").lower()]
        fight_label = m.group("where")
        name = "Rival May/Brendan"
    elif name.startswith("Trainer "):
        name = "Pokémon Trainer " + name[len("Trainer "):]
    for suffix in NAME_SUFFIXES_TO_DROP:
        name = name.removesuffix(suffix)
    room = [t for t in tags if t.lower().endswith("room")]
    if room:
        fight_label = room[0]
    is_double = "double" in tags_lower or "tag battle" in tags_lower or " & " in name or " And " in name
    if "double" in tags_lower and name.startswith("Elite Four"):
        # Each Elite Four member has a singles and a doubles team at one location;
        # fight_label isn't stored, so the name is what tells the two cards apart
        # (and keeps the id RNB_ELITE_FOUR_<NAME>_DOUBLES).
        name += " (Doubles)"

    calc_name = split_tags(block["raw_name"])[0]
    pokemon = []
    for mon in block["mons"]:
        slug = species_slug(mon["name"])
        moves = [MOVE_FIXES.get(m, m) for m in mon["moves"]]
        moves_default = not moves
        if moves_default:
            moves = default_moveset(learnsets, slug, mon["level"] or 1)
        ivs = {k: 31 for k in STAT_KEYS}
        ivs.update(calc_ivs.get((calc_name, slug), {}))
        pokemon.append({
            "name": display_name(mon["name"], slug), "lookup_name": slug, "gender": None, "level": mon["level"],
            "ability": mon["ability"], "item": mon["item"], "nature": mon["nature"], "moves": moves,
            "ivs": ivs, "evs": None, "shiny": False, "tera_type": None, "moves_default": moves_default,
        })

    base_id = "RNB_" + re.sub(r"[^A-Z0-9]+", "_", (name + " " + (fight_label or "")).upper()).strip("_")
    seen[base_id] = seen.get(base_id, 0) + 1
    tid = base_id if seen[base_id] == 1 else f"{base_id}_{seen[base_id]}"
    return {
        "id": tid,
        "trainer_name": name,
        "trainer_class": name.split(" ")[0],
        "sprite": resolve_sprite(name),
        "pic": None,
        "location": DISPLAY_LOCATION.get(display_loc, display_loc),
        "location_key": key,
        "map": None,
        "is_double_battle": is_double,
        # The docs tag every level-cap fight "[Boss]" except the last one on
        # their cap list, Champion Wallace.
        "is_boss": "boss" in tags_lower or name == "Champion Wallace",
        "is_optional": "optional" in tags_lower or "[optional]" in (block["location"] or "").lower(),
        "split": block.get("split"),
        "trainer_items": [],
        "ai_flags": None,
        "starter_filter": starter_filter,
        "fight_label": fight_label,
        "is_post_game": False,
        "is_rematch": False,
        "pokemon": pokemon,
        "battle_order": order,
    }


def parse_trainers() -> list[dict]:
    wb = openpyxl.load_workbook(SOURCE_DIR / "trainer_battles.xlsx", data_only=True)
    learnsets, calc_ivs = load_learnsets(), load_calc_ivs()
    blocks = first_rival_fights()
    for ws in wb.worksheets:
        if ws.title in ("Dex", "Sprites"):
            continue
        tab = read_trainer_blocks(ws)
        for b in tab:
            b["split"] = ws.title
        blocks += tab
    blocks = merge_tag_blocks(blocks)
    out, seen = [], {}
    for b in blocks:
        t = build_trainer(b, len(out) + 1, learnsets, calc_ivs, seen)
        if t:
            out.append(t)
    return out


# ---------------------------------------------------------------------------
# Gyms
# ---------------------------------------------------------------------------
# Run & Bun badge order (Mechanic Changes level-cap list): Brawly before Roxanne,
# Juan is the eighth leader and Wallace the Champion.
GYM_DEFS = [
    (1, "Dewford Town", "Brawly", "Leader Brawly", "Knuckle Badge", "Fighting", "emerald_2"),
    (2, "Rustboro City", "Roxanne", "Leader Roxanne", "Stone Badge", "Rock", "emerald_1"),
    (3, "Mauville City", "Wattson", "Leader Wattson", "Dynamo Badge", "Electric", "emerald_3"),
    (4, "Petalburg City", "Norman", "Leader Norman", "Balance Badge", "Normal", "emerald_5"),
    (5, "Lavaridge Town", "Flannery", "Leader Flannery", "Heat Badge", "Fire", "emerald_4"),
    (6, "Fortree City", "Winona", "Leader Winona", "Feather Badge", "Flying", "emerald_6"),
    (7, "Mossdeep City", "Tate & Liza", "Leader Tate & Liza", "Mind Badge", "Psychic", "emerald_7"),
    (8, "Sootopolis City", "Juan", "Leader Juan", "Rain Badge", "Water", "emerald_8"),
]


def build_gyms(trainers: list[dict], official_caps: dict[str, int]) -> list[dict]:
    by_name = {t["trainer_name"]: t for t in trainers}
    gyms = []
    for num, town, leader, trainer_name, badge, type_, badge_src in GYM_DEFS:
        t = by_name.get(trainer_name)
        if not t:
            raise SystemExit(f"gym {num}: no trainer named {trainer_name!r}")
        gyms.append({
            "gym_number": num, "location": town, "location_key": t["location_key"], "trainer_name": leader,
            "leader_trainer_id": t["id"], "badge_name": badge, "badge_type": f"{type_} type Pokémon",
            # The hack's own cap list (Mechanic Changes), not the ace's level: aces sit a level or two above it.
            "badge_source": badge_src, "level_cap": official_caps[trainer_name.replace("Leader Tate", "Leaders Tate")],
        })
    return gyms


# ---------------------------------------------------------------------------
def write(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def main() -> None:
    meta = load_meta()
    source = meta["sources"]["drive_folder"]
    routes = parse_encounters()
    trainers = parse_trainers()
    # meta.json level caps are {"boss": ..., "cap": ...} objects (older files: [boss, cap] pairs).
    official = dict((c["boss"], c["cap"]) if isinstance(c, dict) else c for c in meta["level_caps"])
    gyms = build_gyms(trainers, official)
    write(LOCATIONS_DIR / "locations_ordered.json", {
        "game": meta["game"], "source": source, "total_locations": len(LOCATIONS_ORDERED),
        "locations": [{"order": i + 1, "name": n, "category": c} for i, (n, c) in enumerate(LOCATIONS_ORDERED)],
    })
    write(LOCATIONS_DIR / "location_encounters.json", {"game": GAME_SLUG, "source": source, "routes": routes})
    write(TRAINERS_DIR / "trainers.json", {"game": GAME_SLUG, "source": source, "trainers": trainers})
    write(TRAINERS_DIR / "gyms.json", {
        "game": GAME_SLUG,
        "notes": "Run & Bun badge order: Brawly, Roxanne, Wattson, Norman, Flannery, Winona, Tate & Liza, Juan. "
                 "Wallace is the Champion. Tate & Liza are one double battle.",
        "gyms": gyms,
    })
    n_mons = sum(len(t["pokemon"]) for t in trainers)
    print(f"routes={len(routes)} trainers={len(trainers)} pokemon={n_mons} gyms={len(gyms)}")


if __name__ == "__main__":
    main()
