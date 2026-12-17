"""Parse SPLIT tabs of the RenPlat community sheet into trainer JSON."""
from __future__ import annotations

import json
import os
import re
import sys

from rp_common import (
    GAME_SLUG,
    TRAINERS_DIR,
    clean_item,
    clean_label,
    normalize_location,
    parse_trainer_header,
    species_display_name,
    species_to_slug,
    starter_from_note,
    title_case,
)

SPLIT_SHEETS = [
    "ROARK SPLiT",
    "GARDENiA SPLiT",
    "FANTINA SPLiT ",
    "MAYLENE SPLiT ",
    "WAKE SPLiT ",
    "BYRON SPLiT",
    "CANDICE SPLiT",
    "VOLKNER SPLiT",
    "CHAMPiON SPLiT",
    "POST GAME",
]

SKIP_LOCATION_SUBSTR = (
    "battle frontier",
    "battle factory",
    "battle hall",
    "battle castle",
    "battle arcade",
    "battle tower",
    "battle park",
)

GYMS = [
    {"gym_number": 1, "location": "Oreburgh City", "location_key": "oreburgh gym",
     "trainer_name": "Roark", "badge_name": "Coal Badge", "badge_type": "Rock type Pokémon",
     "badge_source": "platinum_1", "name_match": "roark"},
    {"gym_number": 2, "location": "Eterna City", "location_key": "eterna gym",
     "trainer_name": "Gardenia", "badge_name": "Forest Badge", "badge_type": "Grass type Pokémon",
     "badge_source": "platinum_2", "name_match": "gardenia"},
    {"gym_number": 3, "location": "Hearthome City", "location_key": "hearthome gym",
     "trainer_name": "Fantina", "badge_name": "Relic Badge", "badge_type": "Ghost type Pokémon",
     "badge_source": "platinum_3", "name_match": "fantina"},
    {"gym_number": 4, "location": "Veilstone City", "location_key": "veilstone gym",
     "trainer_name": "Maylene", "badge_name": "Cobble Badge", "badge_type": "Fighting type Pokémon",
     "badge_source": "platinum_4", "name_match": "maylene"},
    {"gym_number": 5, "location": "Pastoria City", "location_key": "pastoria gym",
     "trainer_name": "Crasher Wake", "badge_name": "Fen Badge", "badge_type": "Water type Pokémon",
     "badge_source": "platinum_5", "name_match": "wake"},
    {"gym_number": 6, "location": "Canalave City", "location_key": "canalave gym",
     "trainer_name": "Byron", "badge_name": "Mine Badge", "badge_type": "Steel type Pokémon",
     "badge_source": "platinum_6", "name_match": "byron"},
    {"gym_number": 7, "location": "Snowpoint City", "location_key": "snowpoint gym",
     "trainer_name": "Candice", "badge_name": "Icicle Badge", "badge_type": "Ice type Pokémon",
     "badge_source": "platinum_7", "name_match": "candice"},
    {"gym_number": 8, "location": "Sunyshore City", "location_key": "sunyshore gym",
     "trainer_name": "Volkner", "badge_name": "Beacon Badge", "badge_type": "Electric type Pokémon",
     "badge_source": "platinum_8", "name_match": "volkner"},
]

SPRITE_BY_CLASS = {
    "youngster": "dp_youngster",
    "lass": "dp_lass",
    "camper": "dp_camper",
    "picnicker": "dp_picnicker",
    "bug catcher": "dp_bug_catcher",
    "schoolkid": "dp_school_kid_m",
    "school kid": "dp_school_kid_m",
    "rival": "dp_barry",
    "pkmn trainer": "dp_barry",
    "gym leader": None,  # resolved by name
    "leader": None,
    "galactic grunt": "dp_galactic_grunt_m",
    "team galactic grunt": "dp_galactic_grunt_m",
    "commander mars": "dp_mars",
    "commander jupiter": "dp_jupiter",
    "commander saturn": "dp_saturn",
    "galactic boss": "dp_cyrus",
    "elite four": None,
    "champion": "dp_cynthia",
    "hiker": "dp_hiker",
    "fisherman": "dp_fisherman",
    "sailor": "dp_sailor",
    "swimmer": "dp_swimmer_m",
    "tuber": "dp_tuber_m",
    "beauty": "dp_beauty",
    "ace trainer": "dp_ace_trainer_m",
    "ace trainer m": "dp_ace_trainer_m",
    "bird keeper": "dp_bird_keeper",
    "black belt": "dp_black_belt",
    "collector": "dp_collector",
    "cowgirl": "dp_cowgirl",
    "cyclist": "dp_cyclist_m",
    "dragon tamer": "dp_dragon_tamer",
    "guitarist": "dp_guitarist",
    "jogger": "dp_jogger",
    "lady": "dp_lady",
    "rich boy": "dp_rich_boy",
    "ninja boy": "dp_ninja_boy",
    "parasol lady": "dp_parasol_lady",
    "pokéfan": "dp_pok_fan_m",
    "pokefan": "dp_pok_fan_m",
    "poke fan": "dp_pok_fan_m",
    "psychic": "dp_psychic",
    "rancher": "dp_rancher",
    "reporter": "dp_reporter",
    "roughneck": "dp_roughneck",
    "ruin maniac": "dp_ruin_maniac",
    "scientist": "dp_scientist",
    "skier": "dp_skier",
    "twins": "dp_twins",
    "veteran": "dp_veteran",
    "worker": "dp_worker",
    "aroma lady": "dp_aroma_lady",
    "artist": "dp_artist",
    "battle girl": "dp_battle_girl",
    "cameraman": "dp_cameraman",
    "clown": "bdsp_clown",
    "idol": "bdsp_idol",
    "gentleman": "dp_gentleman",
    "maid": "dp_maid",
    "officer": "dp_officer",
    "pi": "dp_pi",
    "poké kid": "dp_pok__kid",
    "poke kid": "dp_pok__kid",
    "pokemon ranger": "dp_pok_mon_ranger_m",
    "pokemon breeder": "dp_pok_mon_breeder_m",
    "double team": "dp_double_team",
    "young couple": "dp_young_couple",
    "cheryl": "dp_cheryl",
    "mira": "dp_psychic",
    "riley": "dp_black_belt",
    "marley": "dp_marley",
    "buck": "dp_buck",
    "darach": "dp_ace_trainer_m",
}

SPRITE_BY_NAME = {
    "roark": "dp_roark",
    "gardenia": "dp_gardenia",
    "fantina": "dp_fantina",
    "maylene": "dp_maylene",
    "wake": "dp_crasher_wake",
    "crasher wake": "dp_crasher_wake",
    "byron": "dp_byron",
    "candice": "dp_candice",
    "volkner": "dp_volkner",
    "aaron": "dp_aaron",
    "bertha": "dp_bertha",
    "flint": "dp_flint",
    "lucian": "dp_lucian",
    "cynthia": "dp_cynthia",
    "cyrus": "dp_cyrus",
    "mars": "dp_mars",
    "jupiter": "dp_jupiter",
    "saturn": "dp_saturn",
    "barry": "dp_barry",
    "cheryl": "dp_cheryl",
    "marley": "dp_marley",
    "buck": "dp_buck",
}

LOCATION_HEADER = re.compile(r"^[A-Z0-9 #.'~&/()-]{3,}$")
IV_RE = re.compile(r"(\d+)\s*IV", re.I)
NATURE_RE = re.compile(r"^([A-Za-z]+)(?:\s*\(.*\))?$")


def pokemon_block_starts(max_col: int) -> list[int]:
    """1-indexed start columns of each 8-wide pokemon block: 5, 13, 21, ..."""
    starts = []
    col = 5
    while col + 6 <= max_col:
        starts.append(col)
        col += 8
    return starts


def parse_iv(raw) -> int:
    text = clean_label(raw)
    m = IV_RE.search(text)
    return int(m.group(1)) if m else 0


def parse_nature(raw) -> str | None:
    text = clean_label(raw)
    if not text or text == "?":
        return None
    m = NATURE_RE.match(text)
    return m.group(1) if m else None


def _is_location_header(value) -> bool:
    text = clean_label(value)
    if not text or "[" in text:
        return False
    if text.startswith("=") or text.startswith("http") or text.startswith("("):
        return False
    if text.startswith("LV") or text.startswith("IF YOU") or text[:1].isdigit():
        return False
    # Spinning / facing notes and the card template are not maps.
    if any(tok in text for tok in ("LOOKS ", "SPINNING", "MANDATORY", "OPTIONAL",
                                   "SPRITE", "SITUATED", "TRAINER CAN", "TRAINER GIFTS",
                                   "IF YOU CHOOSE", "IF YOU CHOSE", "DOUBLE BATTLE",
                                   "SUPER POTION", "FULL RESTORE", "HYPER POTION")):
        return False
    if LOCATION_HEADER.match(text):
        return True
    return False


def _cell(row, col_1indexed):
    idx = col_1indexed - 1
    if idx < 0 or idx >= len(row):
        return None
    return row[idx]


def _looks_like_species(value) -> bool:
    text = clean_label(value)
    return bool(re.match(r"^#\d+", text))


def resolve_sprite(trainer_name: str) -> str:
    lower = trainer_name.lower()
    for key, sprite in SPRITE_BY_NAME.items():
        if key in lower:
            return f"data/sprites/{sprite}.webp"
    # class = all but last word
    words = lower.split()
    for length in range(len(words), 0, -1):
        candidate = " ".join(words[:length])
        sprite = SPRITE_BY_CLASS.get(candidate)
        if sprite:
            return f"data/sprites/{sprite}.webp"
    return "data/sprites/dp_youngster.webp"


def parse_pokemon_at(rows: list, name_row: int, start_col: int) -> dict | None:
    """name_row is 0-indexed row of the 'NAME [id]' cell."""
    species_row = name_row - 2
    if species_row < 0:
        return None
    species_cell = _cell(rows[species_row], start_col + 1)
    if not _looks_like_species(species_cell):
        return None
    slug = species_to_slug(species_cell)
    if not slug:
        return None
    level_cell = _cell(rows[species_row], start_col + 6)
    level_text = clean_label(level_cell)
    lm = re.search(r"(\d+)", level_text)
    if not lm:
        return None
    level = int(lm.group(1))

    item_row = name_row + 2
    nature_row = name_row + 3
    item = None
    ability = None
    if item_row < len(rows):
        item = clean_item(_cell(rows[item_row], start_col + 1))
        ability = clean_label(_cell(rows[item_row], start_col + 4)) or None
        if ability == "-":
            ability = None
    nature = None
    iv = 0
    if nature_row < len(rows):
        nature = parse_nature(_cell(rows[nature_row], start_col))
        iv = parse_iv(_cell(rows[nature_row], start_col + 6))
        if nature is None:
            nature = parse_nature(_cell(rows[nature_row], start_col + 1))

    moves = []
    for offset in range(4, 8):
        r = name_row + offset
        if r >= len(rows):
            break
        move = clean_label(_cell(rows[r], start_col))
        if move and move not in {"-", "--"} and not move.startswith("="):
            # Skip leftover BST labels
            if move.lower() in {"hp", "atk", "def", "spa", "spd", "spe", "total"}:
                continue
            moves.append(move)

    return {
        "name": species_display_name(species_cell),
        "lookup_name": slug,
        "level": level,
        "ability": ability,
        "item": item,
        "nature": nature or "Hardy",
        "moves": moves,
        "ivs": {"hp": iv, "at": iv, "df": iv, "sa": iv, "sd": iv, "sp": iv},
        "evs": None,
        "shiny": False,
        "tera_type": None,
        "moves_default": not moves,
    }


def _skip_location(location: str) -> bool:
    loc = location.lower()
    return any(s in loc for s in SKIP_LOCATION_SUBSTR)


def parse_split_rows(sheet_name: str, rows: list) -> list[dict]:
    trainers = []
    location = ""
    max_col = max((len(r) for r in rows), default=0)
    starts = pokemon_block_starts(max(max_col, 27))
    for r_idx, row in enumerate(rows):
        b = _cell(row, 2)
        if _is_location_header(b) and parse_trainer_header(b)[0] is None:
            location = normalize_location(b)
            continue
        name, tid = parse_trainer_header(b)
        if not name or not tid:
            continue
        if _skip_location(location):
            continue
        starter = None
        # Starter note is usually the next row; Dawn/Lucas cards put gender
        # lines in between, so look a few rows down.
        for offset in range(1, 6):
            if r_idx + offset >= len(rows):
                break
            starter = starter_from_note(_cell(rows[r_idx + offset], 2))
            if starter:
                break
        pokemon = []
        for start in starts:
            mon = parse_pokemon_at(rows, r_idx, start)
            if mon:
                pokemon.append(mon)
        if not pokemon:
            continue
        is_double = " & " in name or name.lower().startswith("double")
        trainers.append({
            "id": f"RP_{tid}",
            "trainer_id": tid,
            "trainer_name": name,
            "trainer_class": name.rsplit(" ", 1)[0] if " " in name else name,
            "sprite": resolve_sprite(name),
            "pic": name,
            "location": title_case(location) if location else sheet_name.title(),
            "location_key": location or normalize_location(sheet_name),
            "map": None,
            "is_double_battle": is_double,
            "trainer_items": [],
            "ai": "Boss",
            "starter_filter": starter,
            "fight_label": None,
            "is_post_game": "POST" in sheet_name.upper(),
            "is_rematch": False,
            "pokemon": pokemon,
            "sheet": sheet_name,
        })
    return trainers


_IDENTITY_PREFIXES = (
    "sinnoh pokemon league champion ",
    "sinnoh pokemon league elite four ",
    "hoenn pokemon league champion ",
    "gym leader ",
    "elite four ",
    "champion ",
    "rival ",
)


def trainer_identity(name: str) -> str:
    n = name.lower().strip()
    for prefix in _IDENTITY_PREFIXES:
        if n.startswith(prefix):
            return n[len(prefix):]
    return n


def label_rematches(trainers: list[dict]) -> None:
    """Mark post-game repeats of a story fight. Random E4/Cynthia teams are not rematches."""
    story_locs_by_name: dict[str, set[str]] = {}
    story_idents: set[str] = set()
    for t in trainers:
        if t.get("is_post_game"):
            continue
        name = t["trainer_name"]
        loc = (t.get("location") or "").lower()
        story_locs_by_name.setdefault(name, set()).add(loc)
        story_idents.add(trainer_identity(name))
    for t in trainers:
        loc = (t.get("location") or "").lower()
        ident = trainer_identity(t["trainer_name"])
        fight_area = "fight area" in loc or "battleground" in loc
        post = bool(t.get("is_post_game"))
        is_rematch = False
        if fight_area and ident in story_idents:
            is_rematch = True
        elif post and loc in story_locs_by_name.get(t["trainer_name"], ()):
            is_rematch = True
        t["is_rematch"] = is_rematch
        if is_rematch and "(Rematch)" not in t["trainer_name"]:
            t["trainer_name"] = f"{t['trainer_name']} (Rematch)"


def parse_workbook(xlsx_path: str) -> list[dict]:
    import openpyxl
    wb = openpyxl.load_workbook(xlsx_path, read_only=True, data_only=True)
    all_trainers = []
    seen_ids: set[str] = set()
    for sheet in SPLIT_SHEETS:
        if sheet not in wb.sheetnames:
            print(f"  [WARN] missing sheet {sheet!r}")
            continue
        ws = wb[sheet]
        rows = [row for row in ws.iter_rows(values_only=True)]
        parsed = parse_split_rows(sheet, rows)
        print(f"  {sheet!r}: {len(parsed)} trainers")
        for t in parsed:
            if t["id"] in seen_ids:
                # E4/Champion random teams share a display name but different ids.
                t["id"] = f"{t['id']}_{len(seen_ids)}"
            seen_ids.add(t["id"])
            all_trainers.append(t)
    wb.close()
    label_rematches(all_trainers)
    for i, t in enumerate(all_trainers, 1):
        t["battle_order"] = i
    return all_trainers


def match_gym_leaders(trainers: list[dict]) -> list[dict]:
    gyms = []
    for g in GYMS:
        leader = None
        for t in trainers:
            if t.get("is_rematch"):
                continue
            n = t["trainer_name"].lower()
            if "gym leader" in n and g["name_match"] in n:
                leader = t
                break
        if leader is None:
            print(f"  [WARN] no leader match for {g['trainer_name']}")
            continue
        gyms.append({
            "gym_number": g["gym_number"],
            "location": g["location"],
            "location_key": g["location_key"],
            "trainer_name": g["trainer_name"],
            "leader_trainer_id": leader["id"],
            "badge_name": g["badge_name"],
            "badge_type": g["badge_type"],
            "badge_source": g["badge_source"],
        })
    return gyms


def write_outputs(trainers: list[dict], gyms: list[dict]) -> None:
    os.makedirs(TRAINERS_DIR, exist_ok=True)
    slim = [{k: v for k, v in t.items() if k not in {"sheet", "trainer_id"}} for t in trainers]
    with open(os.path.join(TRAINERS_DIR, "trainers.json"), "w", encoding="utf-8") as f:
        json.dump({"game": GAME_SLUG, "source": "community sheet SPLIT tabs", "trainers": slim}, f)
        f.write("\n")
    with open(os.path.join(TRAINERS_DIR, "gyms.json"), "w", encoding="utf-8") as f:
        json.dump({
            "game": GAME_SLUG,
            "notes": "Sinnoh gyms in walkthrough order. Badge art reused from Platinum.",
            "gyms": gyms,
        }, f, indent=2)
        f.write("\n")
    print(f"wrote {len(slim)} trainers, {len(gyms)} gyms")


def main() -> None:
    xlsx = os.environ.get(
        "RENPLAT_XLSX",
        os.path.join(os.path.expanduser("~"), ".grok", "tmp-renplat", "renplat.xlsx"),
    )
    if not os.path.exists(xlsx):
        sys.exit(f"xlsx not found: {xlsx}")
    trainers = parse_workbook(xlsx)
    gyms = match_gym_leaders(trainers)
    write_outputs(trainers, gyms)


if __name__ == "__main__":
    main()
