"""Parse Heart & Soul's trainer file into tracker-ready trainer records.

Inputs (all under ``../source``, produced by ``extract_repo_data.py``):
  * ``trainers_hns.party``  - every trainer's team in Showdown-like syntax
  * ``map_index.json``      - which map script fights each trainer
  * ``rematch_table.json``  - phone rematch chains and where they happen
  * ``learnsets.json``      - level-up learnsets, for teams without listed moves
Output: ``../trainers/trainers.json``

Pokemon whose entry lists no moves get the moves the game generates: the last
four level-up moves at or below their level (``GiveBoxMonInitialMoveset`` in
``src/pokemon.c``), using the learnsets the game's default settings select.
Those are flagged ``moves_default`` in the output.

Where a trainer is fought comes from the map scripts, so this is the one
place the tracker leans on the game's source rather than the documentation
site: the site lists major battles only and has no location for the ~450
routine trainers. Battle order follows ``LOCATIONS_ORDERED``: trainers are
sorted by where their map falls in the walkthrough, then by the order the
map script fights them.

Trainer definitions that nothing in the game references (leftover HGSS
imports, a developer's test battle) are dropped and reported.

Naming follows the mainline data: ``Youngster Joey``, ``Leader Falkner``,
``Elite Four Will``, ``Champion Lance``, ``Rival 1`` (with ``starter_filter``
set to the player's starter that produces that team), ``Rocket Grunt 12``.
Repeat fights against the same trainer carry a number (``Leader Falkner 2``);
post-game fights say so (``Leader Falkner (Post-Game)``).
"""

from __future__ import annotations

import json
import os
import re
import sys

from hns_common import (
    GAME_SLUG,
    LOCATIONS_DIR,
    SOURCE_DIR,
    TRAINERS_DIR,
    mapsec_to_location,
    species_name_to_slug,
    title_case,
)

sys.path.insert(0, LOCATIONS_DIR)
from LOCATIONS_ORDERED import nth_index, ordered_names  # noqa: E402

# ---------------------------------------------------------------------------
# Trainer file parsing
# ---------------------------------------------------------------------------
HEADER_RE = re.compile(r"^=== (TRAINER_[A-Z0-9_]+) ===\s*$", re.M)
STAT_KEYS = {"HP": "hp", "Atk": "at", "Def": "df", "SpA": "sa", "SpD": "sd", "Spe": "sp"}
NATURE_RE = re.compile(r"^([A-Z][a-z]+) Nature\s*$")


def _parse_stat_line(text: str) -> dict[str, int]:
    """``12 HP / 0 Atk / 31 Spe`` -> {"hp": 12, "at": 0, "sp": 31} (unlisted stats are 0)."""
    out = {v: 0 for v in STAT_KEYS.values()}
    for part in text.split("/"):
        m = re.match(r"\s*(\d+)\s+(HP|Atk|Def|SpA|SpD|Spe)\s*$", part)
        if m:
            out[STAT_KEYS[m.group(2)]] = int(m.group(1))
    return out


def parse_mon(block: str) -> dict:
    lines = [l.rstrip() for l in block.strip().splitlines() if l.strip()]
    first = lines[0]
    if "@" in first:
        species, item = (s.strip() for s in first.split("@", 1))
    else:
        species, item = first.strip(), None
    species = re.sub(r"\s*\((M|F)\)\s*$", "", species)
    mon = {
        "name": species,
        "lookup_name": species_name_to_slug(species),
        "level": None,
        "ability": None,
        "item": item or None,
        "nature": None,
        "moves": [],
        "ivs": None,
        "evs": None,
        "shiny": False,
        "tera_type": None,
    }
    for line in lines[1:]:
        line = line.strip()
        if line.startswith("- "):
            mon["moves"].append(line[2:].strip())
        elif line.startswith("Level:"):
            mon["level"] = int(line.split(":", 1)[1])
        elif line.startswith("Ability:"):
            mon["ability"] = line.split(":", 1)[1].strip()
        elif line.startswith("IVs:"):
            mon["ivs"] = _parse_stat_line(line.split(":", 1)[1])
        elif line.startswith("EVs:"):
            mon["evs"] = _parse_stat_line(line.split(":", 1)[1])
        elif line.startswith("Shiny:"):
            mon["shiny"] = line.split(":", 1)[1].strip().lower() == "yes"
        elif line.startswith("Tera Type:"):
            mon["tera_type"] = line.split(":", 1)[1].strip()
        elif line.startswith("Happiness:") or line.startswith("Gender:") or line.startswith("Ball:"):
            continue
        else:
            m = NATURE_RE.match(line)
            if m:
                mon["nature"] = m.group(1)
            else:
                print(f"  [WARN] unrecognised line in mon block: {line!r}", file=sys.stderr)
    if mon["level"] is None:
        raise ValueError(f"mon without level: {block!r}")
    if mon["nature"] is None:
        mon["nature"] = "Hardy"
    if mon["ivs"] is None:
        mon["ivs"] = {v: 31 for v in STAT_KEYS.values()}
    return mon


def parse_party_file(text: str) -> list[dict]:
    parts = HEADER_RE.split(text)
    trainers = []
    for trainer_id, body in zip(parts[1::2], parts[2::2]):
        chunks = re.split(r"\n\s*\n+", body.strip())
        header: dict[str, str] = {}
        for line in chunks[0].splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                header[k.strip()] = v.strip()
        items = [i.strip() for i in header.get("Items", "").split("/") if i.strip()]
        trainers.append({
            "id": trainer_id,
            "name": header.get("Name", ""),
            "class": header.get("Class", ""),
            "pic": header.get("Pic", ""),
            "double": header.get("Double Battle", "No").lower() == "yes",
            "ai": header.get("AI", ""),
            "items": items,
            "pokemon": [parse_mon(c) for c in chunks[1:] if c.strip()],
        })
    return trainers


# ---------------------------------------------------------------------------
# Naming
# ---------------------------------------------------------------------------
# Trainer file classes end in " Hns"; the display class is what the game shows.
CLASS_DISPLAY = {
    "Leader": "Leader",
    "Leader Kanto": "Leader",
    "Elite Four": "Elite Four",
    "Champion": "Champion",
    "Rival": "Rival",
    "Team Rocket": "Rocket Grunt",
    "Rocket Admin": "Rocket Executive",
    "Mystery Man": "",            # Eusine
    "Pkmn Trainer 1": "Pkmn Trainer",
    "Cooltrainer": "Cooltrainer",
    "Psychic M": "Psychic",
    "Swimmer M": "Swimmer",
    "Swimmer F": "Swimmer",
    "Tuber M": "Tuber",
    "Professor": "Professor",
    "Developer": "Developer",
}

# Player's starter -> the starter the rival steals (rival counters the player).
RIVAL_STARTER_FOR_PLAYER = {"chikorita": "Totodile", "cyndaquil": "Chikorita", "totodile": "Cyndaquil"}


def clean_class(raw: str) -> str:
    cls = re.sub(r"\s+Hn[sS]$", "", raw.strip())
    return CLASS_DISPLAY.get(cls, cls)


PERSON_NAME_OVERRIDES = {"LTSURGE": "Lt. Surge", "LT SURGE": "Lt. Surge"}


def clean_person_name(raw: str) -> str:
    name = raw.strip()
    if name.upper() in PERSON_NAME_OVERRIDES:
        return PERSON_NAME_OVERRIDES[name.upper()]
    name = re.sub(r"\s*&\s*", " & ", name)
    return " ".join(w[:1].upper() + w[1:].lower() if w != "&" else w for w in name.split())


def id_suffix(trainer_id: str) -> tuple[str, str | None]:
    """``TRAINER_JOEY_2_HNS`` -> ("JOEY", "2"); ``TRAINER_FALKNER_POSTOBC_HNS`` -> ("FALKNER", "POSTOBC")."""
    core = trainer_id.removeprefix("TRAINER_").removesuffix("_HNS")
    m = re.match(r"^(.*?)_(\d+|POSTOBC|OBC|\d+_\d+)$", core)
    if m:
        return m.group(1), m.group(2)
    return core, None


def build_trainer_name(t: dict) -> tuple[str, str | None, str | None]:
    """Returns (trainer_name, starter_filter, fight_label)."""
    cls = clean_class(t["class"])
    base, suffix = id_suffix(t["id"])
    person = clean_person_name(t["name"])
    starter_filter = None
    fight_label = None

    if cls == "Rival":
        m = re.match(r"^RIVAL_(CHIKORITA|CYNDAQUIL|TOTODILE)$", base)
        rival_starter = m.group(1).lower() if m else None
        starter_filter = RIVAL_STARTER_FOR_PLAYER.get(rival_starter) if rival_starter else None
        return f"Rival {suffix}", starter_filter, None

    if cls == "Rocket Grunt":
        if person.upper() == "GRUNT":
            n = suffix or "1"
            return f"Rocket Grunt {n}", None, None
        name = f"Rocket Grunt {person}"
    elif cls == "Rocket Executive":
        if person.lower() == "giovanni":
            name = "Giovanni"
        else:
            name = f"Rocket Executive {person}"
    elif cls == "":
        name = person
    elif cls == "Pkmn Trainer":
        name = f"Pkmn Trainer {person}"
    else:
        name = f"{cls} {person}"

    if suffix in ("POSTOBC", "OBC"):
        fight_label = "Post-Game"
        name = f"{name} (Post-Game)"
    elif suffix and "_" in suffix:
        # Gym leader teams that depend on how many later badges you already
        # hold (PRYCE_1_2 / PRYCE_1_3 and friends).
        variant = suffix.split("_")[1]
        fight_label = f"Variant {variant}"
        name = f"{name} (Variant {variant})"
    elif suffix and suffix != "1" and not base.endswith("_BF_BRAIN"):
        name = f"{name} {suffix}"
    return name, starter_filter, fight_label


# ---------------------------------------------------------------------------
# Locations
# ---------------------------------------------------------------------------
# Interior maps that deserve a more specific location than their section.
LOCATION_DETAIL = [
    # Blaine's gym sits inside Seafoam Islands but is still the Cinnabar Gym.
    (re.compile(r"SEAFOAM_ISLANDS_GYM"), lambda sec: "cinnabar gym"),
    (re.compile(r"_GYM_HNS$"), lambda sec: f"{sec.split()[0]} gym"),
    (re.compile(r"RADIO_TOWER"), lambda sec: "goldenrod radio tower"),
    (re.compile(r"GOLDENROD_CITY_UNDERGROUND"), lambda sec: "goldenrod underground"),
    (re.compile(r"ECRUTEAK_CITY_THEATER"), lambda sec: "ecruteak dance theater"),
    (re.compile(r"POKEMON_LEAGUE|INDIGO_PLATEAU"), lambda sec: "indigo plateau"),
    (re.compile(r"FIGHTING_DOJO"), lambda sec: "saffron city"),
    (re.compile(r"MT_SILVER_SUMMIT"), lambda sec: "mt silver"),
]


def location_key_for_map(map_id: str, mapsec: str) -> str:
    sec = mapsec_to_location(mapsec)
    for pattern, fn in LOCATION_DETAIL:
        if pattern.search(map_id):
            return fn(sec)
    return sec


# Maps whose trainers belong to a later visit than the map's first appearance.
MAP_VISIT_OVERRIDES: dict[str, tuple[str, int]] = {
    # Route 46's southern strip is walked on day one; its trainers stand on
    # the northern half reached from Route 45 much later.
    "MAP_ROUTE46_HNS": ("route 46", 2),
}

# Fights whose place in the walkthrough is not simply "the map they are on".
# (location, nth visit of that location in LOCATIONS_ORDERED)
ORDER_OVERRIDES: list[tuple[re.Pattern, tuple[str, int]]] = [
    (re.compile(r"^TRAINER_(WILL|KOGA|BRUNO|KAREN)_1_HNS$"), ("indigo plateau", 1)),
    (re.compile(r"^TRAINER_LANCE_1_HNS$"), ("indigo plateau", 1)),
    (re.compile(r"^TRAINER_(WILL|KOGA|BRUNO|KAREN)_2_HNS$"), ("indigo plateau", 2)),
    (re.compile(r"^TRAINER_LANCE_2_HNS$"), ("indigo plateau", 2)),
    (re.compile(r"^TRAINER_LANCE_3_HNS$"), ("indigo plateau", 2)),
    (re.compile(r"^TRAINER_RIVAL_[A-Z]+_7_HNS$"), ("indigo plateau", 2)),
    (re.compile(r"^TRAINER_RIVAL_[A-Z]+_5_HNS$"), ("victory road", 1)),
    (re.compile(r"^TRAINER_GIOVANNI_HNS$"), ("tohjo falls", 2)),
    (re.compile(r"_BF_BRAIN_HNS$"), ("battle frontier", 1)),
]
POST_GAME_RE = re.compile(r"_(POSTOBC|OBC)_HNS$")
# Johto gym leader rematches unlock once you reach Vermilion; they are fought
# back in Johto, so they sort with the Kanto leg rather than the Johto one.
JOHTO_LEADER_REMATCH_RE = re.compile(r"^TRAINER_(FALKNER|BUGSY|WHITNEY|MORTY|CHUCK|JASMINE|PRYCE|CLAIR)_2_HNS$")

# Trainers the game only references from code, not from a map script.
CODE_ONLY_LOCATIONS = {
    "TRAINER_LANCE_3_HNS": "MAP_POKEMON_LEAGUE_CHAMPIONS_ROOM_HNS",
    "TRAINER_ANABEL_BF_BRAIN_HNS": "MAP_BATTLE_FRONTIER_HNS",
    "TRAINER_TUCKER_BF_BRAIN_HNS": "MAP_BATTLE_FRONTIER_HNS",
    "TRAINER_SPENSER_BF_BRAIN_HNS": "MAP_BATTLE_FRONTIER_HNS",
    "TRAINER_GRETA_BF_BRAIN_HNS": "MAP_BATTLE_FRONTIER_HNS",
    "TRAINER_NOLAND_BF_BRAIN_HNS": "MAP_BATTLE_FRONTIER_HNS",
    "TRAINER_LUCY_BF_BRAIN_HNS": "MAP_BATTLE_FRONTIER_HNS",
    "TRAINER_BRANDON_BF_BRAIN_HNS": "MAP_BATTLE_FRONTIER_HNS",
}

# Display names that do not map to a species constant one-to-one.
_SPECIES_CONSTANT_ALIASES = {"SPECIES_DUDUNSPARCE": "SPECIES_DUDUNSPARCE_TWO_SEGMENT"}


def species_constant(display_name: str) -> str:
    name = re.sub(r"\s*\((M|F)\)\s*$", "", display_name.strip())
    name = name.replace("'", "").replace("\u2019", "").replace(".", "").replace("\ufffd", "")
    const = "SPECIES_" + re.sub(r"[\s-]+", "_", name).upper()
    return _SPECIES_CONSTANT_ALIASES.get(const, const)


def default_moveset(learnset: list[list], level: int) -> list[str]:
    """The game's initial moveset: walk the learnset up to ``level``, keeping
    the four most recent distinct moves."""
    moves: list[str] = []
    for move_level, move in learnset:
        if move_level > level:
            break
        if move_level == 0 or move in moves:
            continue
        if len(moves) < 4:
            moves.append(move)
        else:
            moves = moves[1:] + [move]
    return moves


def sprite_path(pic: str) -> str:
    return "data/sprites/hns_" + re.sub(r"\s+", "_", pic.strip().lower()) + ".webp"


def main() -> None:
    with open(os.path.join(SOURCE_DIR, "trainers_hns.party"), encoding="utf-8") as f:
        parsed = parse_party_file(f.read())
    with open(os.path.join(SOURCE_DIR, "map_index.json"), encoding="utf-8") as f:
        map_index = json.load(f)
    with open(os.path.join(SOURCE_DIR, "rematch_table.json"), encoding="utf-8") as f:
        rematches = json.load(f)
    with open(os.path.join(SOURCE_DIR, "learnsets.json"), encoding="utf-8") as f:
        learnsets = json.load(f)
    abilities_path = os.path.join(SOURCE_DIR, "abilities.json")
    if os.path.exists(abilities_path):
        with open(abilities_path, encoding="utf-8") as f:
            abilities_map = json.load(f)
    else:
        abilities_map = {}

    missing_learnsets: set[str] = set()
    for t in parsed:
        for mon in t["pokemon"]:
            mon["moves_default"] = False
            sc = species_constant(mon["name"])
            if not mon["moves"]:
                table = learnsets.get(sc)
                if table is None:
                    missing_learnsets.add(mon["name"])
                else:
                    mon["moves"] = default_moveset(table, mon["level"])
                    mon["moves_default"] = True
            if not mon["ability"] and sc in abilities_map:
                mon["ability"] = abilities_map[sc]
    if missing_learnsets:
        print(f"  [WARN] no learnset for: {sorted(missing_learnsets)}", file=sys.stderr)

    # Where each trainer is fought, in script order.
    placement: dict[str, tuple[str, int]] = {}
    # The Fighting Dojo's VIP room re-fights every gym leader; a leader's own
    # gym is where they are met first, so that room only places trainers
    # nothing else does.
    for pass_no in (0, 1):
        for map_id, meta in map_index.items():
            is_dojo = "FIGHTING_DOJO_VIP" in map_id
            if is_dojo != bool(pass_no):
                continue
            for i, ref in enumerate(meta["trainers"]):
                if ref["is_battle"] and ref["id"] not in placement:
                    placement[ref["id"]] = (map_id, i)
    for trainer_id, info in rematches.items():
        if trainer_id not in placement:
            base_pos = placement.get(info["base"], (info["map"], 0))
            placement[trainer_id] = (info["map"], base_pos[1] * 10 + info["tier"])
    for trainer_id, map_id in CODE_ONLY_LOCATIONS.items():
        placement.setdefault(trainer_id, (map_id, 0))

    known_locations = ordered_names()
    records = []
    dropped = []
    for t in parsed:
        if t["id"] not in placement:
            dropped.append(t["id"])
            continue
        map_id, script_pos = placement[t["id"]]
        meta = map_index.get(map_id)
        if meta:
            location_key = location_key_for_map(map_id, meta["mapsec"])
        else:
            location_key = mapsec_to_location(map_id.replace("MAP_", "MAPSEC_"))

        visit = 1
        if map_id in MAP_VISIT_OVERRIDES:
            location_key, visit = MAP_VISIT_OVERRIDES[map_id]
        for pattern, (loc, nth) in ORDER_OVERRIDES:
            if pattern.search(t["id"]):
                location_key, visit = loc, nth
                break

        order_index = nth_index(location_key, visit)
        if order_index is None:
            order_index = nth_index(location_key, 1)
        if order_index is None:
            print(f"  [WARN] {t['id']}: location {location_key!r} not in LOCATIONS_ORDERED", file=sys.stderr)
            order_index = len(known_locations)

        # Phone rematches, Johto leader rematches and post-game fights sort
        # after the main story so their levels do not read as outliers.
        phase = 0
        if t["id"] in rematches and rematches[t["id"]]["tier"] > 0:
            phase = 1
        if JOHTO_LEADER_REMATCH_RE.search(t["id"]):
            phase = 1
        if POST_GAME_RE.search(t["id"]) or t["id"] in CODE_ONLY_LOCATIONS and "_BF_BRAIN" in t["id"]:
            phase = 2

        name, starter_filter, fight_label = build_trainer_name(t)
        records.append({
            "id": t["id"],
            "trainer_name": name,
            "trainer_class": clean_class(t["class"]) or "Pkmn Trainer",
            "sprite": sprite_path(t["pic"]),
            "pic": t["pic"],
            "location": title_case(location_key),
            "location_key": location_key,
            "map": map_id,
            "is_double_battle": t["double"],
            "trainer_items": t["items"],
            "ai": t["ai"],
            "starter_filter": starter_filter,
            "fight_label": fight_label,
            "is_post_game": phase == 2,
            "is_rematch": phase == 1,
            "_sort": (phase, order_index, script_pos, t["id"]),
            "pokemon": t["pokemon"],
        })

    records.sort(key=lambda r: r["_sort"])
    for i, r in enumerate(records, start=1):
        r["battle_order"] = i
        del r["_sort"]

    out = {
        "game": GAME_SLUG,
        "source": "src/data/trainers_hns.party (pokehns-expansion)",
        "dropped_unreferenced": dropped,
        "trainers": records,
    }
    os.makedirs(TRAINERS_DIR, exist_ok=True)
    path = os.path.join(TRAINERS_DIR, "trainers.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)

    n_mons = sum(len(r["pokemon"]) for r in records)
    print(f"wrote {len(records)} trainers ({n_mons} pokemon) to {path}", file=sys.stderr)
    print(f"dropped {len(dropped)} trainers no map script or code references: {dropped}", file=sys.stderr)


if __name__ == "__main__":
    main()
