"""Parse the Emerald Kaizo mastersheet into encounter + trainer JSON.

The mastersheet is a walkthrough-order Google Doc export. Location headers,
wild tables, and trainer blocks are interleaved. Trainer-name ``[11]`` is an
AI flag; Pokemon-line ``[24|Hasty]`` is IVs/nature. Those two encodings are
not interchangeable.

Usage (from this directory or repo root):
    python parse_mastersheet.py
    python parse_mastersheet.py --input path/to/ek-mastersheet.txt
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import OrderedDict
from pathlib import Path

HACK_DIR = Path(__file__).resolve().parents[1]
SOURCE_PATH = HACK_DIR / "source" / "ek-mastersheet.txt"
LOCATIONS_DIR = HACK_DIR / "locations"
TRAINERS_DIR = HACK_DIR / "trainers"

GAME_SLUG = "emerald-kaizo"
GAME_TITLE = "Pokemon Emerald Kaizo"
REGION_NAME = "hoenn"
GENERATION_ID = 13
REGION_ID = 14
VERSION_ID = 103
STARTERS = ["treecko", "torchic", "mudkip"]

NATURES = {
    "hardy", "lonely", "brave", "adamant", "naughty", "bold", "docile",
    "relaxed", "impish", "lax", "timid", "hasty", "serious", "jolly",
    "naive", "modest", "mild", "quiet", "bashful", "rash", "calm",
    "gentle", "sassy", "careful", "quirky",
}

METHOD_MAP = {
    "grass": "walk",
    "cave": "walk",
    "desert": "walk",
    "tower": "walk",
    "surfing": "surf",
    "old rod": "old-rod",
    "good rod": "good-rod",
    "super rod": "super-rod",
    "rock smash": "rock-smash",
    "gift": "gift",
    "diving": "dive",
}

SPECIES_ALIASES = {
    "nidoran-m": "nidoran-m",
    "nidoran-f": "nidoran-f",
    "mr-mime": "mr-mime",
    "farfetchd": "farfetchd",
    "ho-oh": "ho-oh",
    "porygon2": "porygon2",
    "porygon-z": "porygon-z",
    "deoxys-f": "deoxys",
    "deoxys-a": "deoxys-attack",
    "deoxys-d": "deoxys-defense",
    "deoxys-s": "deoxys-speed",
    "deoxys": "deoxys",
    "unown": "unown",
}

SPRITE_BY_NAME = {
    "roxanne": "rs_roxanne",
    "brawly": "rs_brawly",
    "wattson": "rs_wattson",
    "flannery": "rs_flannery",
    "norman": "rs_norman",
    "winona": "rs_winona",
    "tate": "rs_tate_and_liza",
    "liza": "rs_tate_and_liza",
    "wallace": "rs_wallace",
    "juan": "rs_juan",
    "sidney": "rs_sidney",
    "phoebe": "rs_phoebe",
    "glacia": "rs_glacia",
    "drake": "rs_drake",
    "steven": "rs_steven",
    "wally": "rs_wally",
    "may": "oras_may",
    "brendan": "oras_brendan",
    "red": "hgss_red",
    "archie": "rs_archie",
    "maxie": "rs_maxie",
    "matt": "rs_matt",
    "shelly": "rs_shelly",
    "tabitha": "rs_tabitha",
    "courtney": "rs_courtney",
}

SPRITE_BY_CLASS = {
    "youngster": "rs_youngster",
    "lass": "rs_lass",
    "bug catcher": "rs_bug_catcher",
    "bug maniac": "rs_bug_maniac",
    "fisherman": "rs_fisherman",
    "lady": "rs_lady",
    "rich boy": "rs_rich_boy",
    "twins": "rs_twins",
    "sr and jr": "rs_sr_and_jr",
    "sis and bro": "rs_sis_and_bro",
    "school kid": "rs_school_kid_m",
    "hiker": "rs_hiker",
    "bird keeper": "rs_bird_keeper",
    "sailor": "rs_sailor",
    "tuber": "rs_tuber_m",
    "swimmer": "rs_swimmer_m",
    "kindler": "rs_kindler",
    "collector": "rs_collector",
    "guitarist": "rs_guitarist",
    "psychic": "rs_psychic",
    "hex maniac": "rs_hex_maniac",
    "ninja boy": "rs_ninja_boy",
    "camper": "rs_camper",
    "picnicker": "rs_picnicker",
    "black belt": "rs_black_belt",
    "battle girl": "rs_battle_girl",
    "expert": "rs_expert_m",
    "cooltrainer": "rs_cooltrainer_m",
    "cool trainer": "rs_cooltrainer_m",
    "pokemaniac": "rs_pok_maniac",
    "poke maniac": "rs_pok_maniac",
    "pokémaniac": "rs_pok_maniac",
    "pokefan": "rs_pok_fan_m",
    "pokéfan": "rs_pok_fan_m",
    "poke fan": "rs_pok_fan_m",
    "pokemon breeder": "rs_pok_mon_breeder_m",
    "pkmn breeder": "rs_pok_mon_breeder_m",
    "pokéman breeder": "rs_pok_mon_breeder_m",
    "pokemon ranger": "rs_pok_mon_ranger_m",
    "triathlete": "rs_triathlete_runner_m",
    "parasol lady": "rs_parasol_lady",
    "aroma lady": "rs_aroma_lady",
    "beauty": "rs_beauty",
    "gentleman": "rs_gentleman",
    "ruin maniac": "rs_ruin_maniac",
    "dragon tamer": "rs_dragon_tamer",
    "old couple": "rs_old_couple",
    "young couple": "rs_young_couple",
    "team magma grunt": "rs_team_magma_grunt_m",
    "magma grunt": "rs_team_magma_grunt_m",
    "team aqua grunt": "rs_team_aqua_grunt_m",
    "aqua grunt": "rs_team_aqua_grunt_m",
    "pkmn trainer": "rs_wally",
}

GYM_DEFS = [
    {"gym_number": 1, "location": "Rustboro City", "location_key": "rustboro city",
     "trainer_name": "Roxanne", "badge_name": "Stone Badge", "badge_type": "Rock type Pokémon",
     "badge_source": "emerald_1", "match": ("roxanne",)},
    {"gym_number": 2, "location": "Dewford Town", "location_key": "dewford town",
     "trainer_name": "Brawly", "badge_name": "Knuckle Badge", "badge_type": "Fighting type Pokémon",
     "badge_source": "emerald_2", "match": ("brawly",)},
    {"gym_number": 3, "location": "Mauville City", "location_key": "mauville city",
     "trainer_name": "Wattson", "badge_name": "Dynamo Badge", "badge_type": "Electric type Pokémon",
     "badge_source": "emerald_3", "match": ("wattson",)},
    {"gym_number": 4, "location": "Lavaridge Town", "location_key": "lavaridge gym",
     "trainer_name": "Flannery", "badge_name": "Heat Badge", "badge_type": "Fire type Pokémon",
     "badge_source": "emerald_4", "match": ("flannery",)},
    {"gym_number": 5, "location": "Petalburg City", "location_key": "petalburg gym",
     "trainer_name": "Norman", "badge_name": "Balance Badge", "badge_type": "Normal type Pokémon",
     "badge_source": "emerald_5", "match": ("norman",)},
    {"gym_number": 6, "location": "Fortree City", "location_key": "fortree city",
     "trainer_name": "Winona", "badge_name": "Feather Badge", "badge_type": "Flying type Pokémon",
     "badge_source": "emerald_6", "match": ("winona",)},
    {"gym_number": 7, "location": "Mossdeep City", "location_key": "mossdeep city",
     "trainer_name": "Tate & Liza", "badge_name": "Mind Badge", "badge_type": "Psychic type Pokémon",
     "badge_source": "emerald_7", "match": ("tate", "liza")},
    {"gym_number": 8, "location": "Sootopolis City", "location_key": "sootopolis city",
     "trainer_name": "Wallace", "badge_name": "Rain Badge", "badge_type": "Water type Pokémon",
     "badge_source": "emerald_8", "match": ("wallace",)},
]

HEADER_RE = re.compile(r"^[-]{5,}$")
TRAINER_START_RE = re.compile(r"^>{5,}$")
ENCOUNTER_RE = re.compile(
    r"^(Grass|Surfing|Old Rod|Good Rod|Super Rod|Cave|Desert|Tower|Rock Smash|Gift|Diving)"
    r"(?:\s*\[([^\]]+)\])?"
    r"\s*\(([^)]+)\):\s*(.+)$",
    re.I,
)
STARTER_RE = re.compile(r"\(if the player picked (Treecko|Torchic|Mudkip)\)", re.I)
AI_TAG_RE = re.compile(r"\[(\d+)\]")
DOUBLE_RE = re.compile(r"\[Double Battle(?: with [^\]]+)?\]", re.I)


def parse_iv_nature(text: str | None) -> tuple[int | None, str | None]:
    if not text:
        return None, None
    raw = text.strip()
    if not raw:
        return None, None
    if "|" in raw:
        left, right = [p.strip() for p in raw.split("|", 1)]
        if left.isdigit() and not right.isdigit():
            return int(left), _title_nature(right)
        if right.isdigit() and not left.isdigit():
            return int(right), _title_nature(left)
        if left.isdigit() and right.isdigit():
            return int(left), None
        return None, _title_nature(left)
    if raw.isdigit():
        return int(raw), None
    if raw.lower() in NATURES:
        return None, _title_nature(raw)
    return None, None


def _title_nature(name: str) -> str:
    return name[:1].upper() + name[1:].lower()


def species_to_slug(name: str, gender: str | None = None) -> str:
    text = name.strip()
    text = text.replace("’", "").replace("'", "")
    text = text.replace(".", "")
    text = re.sub(r"\s+", "-", text.lower())
    text = re.sub(r"-+", "-", text).strip("-")
    if text in ("nidoran", "nidoran-m", "nidoran-f") and gender in ("m", "f"):
        text = f"nidoran-{gender}"
    return SPECIES_ALIASES.get(text, text)


def species_display(name: str) -> str:
    text = name.strip()
    if text.isupper() and re.fullmatch(r"[A-Z0-9' .-]+", text):
        text = text.title()
    return text


def normalize_item(item: str | None) -> str | None:
    if not item:
        return None
    text = item.strip()
    if not text:
        return None
    if text.isupper():
        return text.title()
    return text


def _compact_move(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", text.lower())


# Compact dump spellings -> display names that hyphenate to PokeAPI slugs.
# The mastersheet glues two-word moves (Thunderpunch) and keeps old names
# (Faint Attack, X-Scissors, Hi Jump Kick, HP Grass).
MOVE_DISPLAY_BY_COMPACT = {
    "ancientpower": "Ancient Power",
    "solarbeam": "Solar Beam",
    "thunderpunch": "Thunder Punch",
    "extremespeed": "Extreme Speed",
    "selfdestruct": "Self-Destruct",
    "softboiled": "Soft-Boiled",
    "dragonbreath": "Dragon Breath",
    "bubblebeam": "Bubble Beam",
    "grasswhistle": "Grass Whistle",
    "sonicboom": "Sonic Boom",
    "thundershock": "Thunder Shock",
    "poisonpowder": "Poison Powder",
    "dynamicpunch": "Dynamic Punch",
    "sludgebomb": "Sludge Bomb",
    "xscissors": "X-Scissor",
    "xscissor": "X-Scissor",
    "hijumpkick": "High Jump Kick",
    "highjumpkick": "High Jump Kick",
    "faintattack": "Feint Attack",
    "feintattack": "Feint Attack",
}


def normalize_move(move: str) -> str | None:
    text = move.strip().strip(":").strip()
    if not text or set(text) <= {"-"}:
        return None
    text = re.sub(r"\s*-\s*", "-", text)
    text = re.sub(r"\s+", " ", text).strip()
    compact = _compact_move(text)
    if compact.startswith("hiddenpower") or re.fullmatch(r"hp[a-z]+", compact):
        return "Hidden Power"
    aliased = MOVE_DISPLAY_BY_COMPACT.get(compact)
    if aliased:
        return aliased
    if text.isupper():
        return text.title()
    return text


def parse_pokemon_line(line: str) -> dict | None:
    raw = line.strip()
    if not raw or raw.startswith("*") or "Lv." not in raw:
        return None

    m = re.search(r"\s+\+(\d+)\s*$", raw)
    if m:
        raw = raw[: m.start()].rstrip()

    bracket = None
    m = re.search(r"\s*\[([^\]]+)\]\s*$", raw)
    if m:
        bracket = m.group(1).strip()
        raw = raw[: m.start()].rstrip()

    raw = re.sub(r"(Lv\.\s*\d+)\s*;", r"\1:", raw)
    raw = re.sub(r":\s*(Lv\.)", r" \1", raw)

    m = re.search(r"^(.*?)\s+Lv\.\s*(\d+)\s*(?:\((m|f)\))?\s*(.*)$", raw, re.I)
    if not m:
        return None
    species_part = m.group(1).strip()
    level = int(m.group(2))
    gender = m.group(3).lower() if m.group(3) else None
    rest = m.group(4).strip()

    gm = re.search(r"\s*\(([mf])\)\s*$", species_part, re.I)
    if gm:
        gender = gm.group(1).lower()
        species_part = species_part[: gm.start()].strip()

    if rest.startswith(":"):
        rest = rest[1:].strip()

    item = None
    moves_text = rest
    if moves_text.startswith("@"):
        im = re.match(r"@\s*(.+?)\s*:\s*(.*)$", moves_text)
        if im:
            item = im.group(1).strip()
            moves_text = im.group(2).strip()
            if moves_text.startswith(":"):
                moves_text = moves_text[1:].strip()
        else:
            item = moves_text[1:].strip()
            moves_text = ""

    moves = []
    for part in moves_text.split(","):
        mv = normalize_move(part)
        if mv:
            moves.append(mv)

    iv_n, nature = parse_iv_nature(bracket)
    ivs = None
    if iv_n is not None:
        ivs = {k: iv_n for k in ("hp", "at", "df", "sa", "sd", "sp")}

    return {
        "name": species_display(species_part),
        "lookup_name": species_to_slug(species_part, gender),
        "gender": gender,
        "level": level,
        "ability": None,
        "item": normalize_item(item),
        "nature": nature,
        "moves": moves,
        "ivs": ivs,
        "evs": None,
        "shiny": False,
        "tera_type": None,
        "moves_default": False,
    }


def parse_trainer_header(line: str) -> dict:
    raw = line.strip()
    is_double = bool(DOUBLE_RE.search(raw))
    raw_wo_double = DOUBLE_RE.sub("", raw).strip()

    starter = None
    sm = STARTER_RE.search(raw_wo_double)
    if sm:
        starter = sm.group(1).lower()
        raw_wo_double = STARTER_RE.sub("", raw_wo_double).strip()

    ai_flags = 7
    am = AI_TAG_RE.search(raw_wo_double)
    if am:
        ai_flags = int(am.group(1))
        raw_wo_double = AI_TAG_RE.sub("", raw_wo_double).strip()

    name = re.sub(r"\s+", " ", raw_wo_double).strip()
    if re.match(r"^Leader\s+#\d+\s+", name, re.I):
        name = re.sub(r"^(Leader)\s+#\d+\s+", r"\1 ", name, flags=re.I)
    return {
        "trainer_name": name,
        "ai_flags": ai_flags,
        "is_double_battle": is_double,
        "starter_filter": starter,
    }


def _parse_levels(token: str) -> tuple[int | None, int | None, str | None]:
    t = token.strip()
    if t.lower() == "egg":
        return 1, 1, "egg"
    m = re.fullmatch(r"(\d+)\s*-\s*(\d+)", t)
    if m:
        return int(m.group(1)), int(m.group(2)), None
    if t.isdigit():
        n = int(t)
        return n, n, None
    return None, None, t.lower()


def parse_encounter_line(line: str) -> list[dict] | None:
    raw = line.strip()
    if not raw or raw.startswith("*"):
        return None
    m = ENCOUNTER_RE.match(raw)
    if not m:
        return None
    method_raw, sub, level_tok, rest = m.group(1), m.group(2), m.group(3), m.group(4)
    method = METHOD_MAP[method_raw.lower()]
    sub_area = sub.strip().lower() if sub else None
    min_lv, max_lv, special = _parse_levels(level_tok)

    rows = []
    last_rate = 100 if method == "gift" else None
    for rate, species_tok in _iter_encounter_species(rest, last_rate):
        last_rate = rate
        gm = re.search(r"\s*\(([mf])\)\s*$", species_tok, re.I)
        gender = gm.group(1).lower() if gm else None
        species_name = species_tok[: gm.start()].strip() if gm else species_tok
        rows.append({
            "lookup_name": species_to_slug(species_name, gender),
            "name": species_display(species_name),
            "min_level": min_lv if min_lv is not None else 1,
            "max_level": max_lv if max_lv is not None else 1,
            "method": method,
            "rate": rate if rate is not None else 100,
            "sub_area": sub_area,
            "special": method == "gift",
            "special_condition": special,
        })
    return rows or None


def _iter_encounter_species(rest: str, last_rate: int | None) -> list[tuple[int | None, str]]:
    """Split an encounter tail into (rate, species) pairs.

    The sheet usually writes ``20% Meowth``. Mauville writes ``Elekid 20%``.
    A few cave lines omit a comma: ``4% Houndour 1% Duskull``.
    """
    out: list[tuple[int | None, str]] = []
    for chunk in rest.split(","):
        piece = chunk.strip()
        if not piece:
            continue
        # The sheet writes the apostrophe straight, curly or not at all.
        piece = re.sub(r"\s*\([^)]*can['\u2019]?t get anything[^)]*\)\s*$", "", piece, flags=re.I).strip()
        for rate, species in _parse_encounter_chunk(piece, last_rate):
            last_rate = rate
            out.append((rate, species))
    return out


def _parse_encounter_chunk(piece: str, last_rate: int | None) -> list[tuple[int | None, str]]:
    rm = re.match(r"^(\d+)%\s+(.+)$", piece)
    if rm:
        rate = int(rm.group(1))
        rest = rm.group(2).strip()
        extra = re.search(r"\s+(\d+)%\s+", rest)
        if extra:
            first = rest[: extra.start()].strip()
            leftover = rest[extra.start():].strip()
            return [(rate, first), *_parse_encounter_chunk(leftover, rate)]
        return [(rate, rest)]
    rm = re.match(r"^(.+?)\s+(\d+)%$", piece)
    if rm:
        return [(int(rm.group(2)), rm.group(1).strip())]
    if last_rate is None:
        last_rate = 0
    return [(last_rate, piece)]


def _location_key(name: str) -> str:
    text = re.sub(r"\s+", " ", name.strip().lower())
    return re.sub(r"\s*\(optional\)\s*$", "", text).strip()


def _title(name: str) -> str:
    small = {"of", "the", "and"}
    words = name.split()
    out = []
    for i, w in enumerate(words):
        if i and w in small:
            out.append(w)
        elif re.fullmatch(r"b?\d+f", w):
            out.append(w.upper())
        else:
            out.append(w[:1].upper() + w[1:])
    return " ".join(out)


def categorize(name: str) -> str:
    n = name.lower()
    if "gym" in n:
        return "gym"
    if n.startswith("route ") or n.startswith("underwater"):
        return "route"
    if "town" in n or "city" in n:
        return "town"
    return "dungeon"


def _is_sub_location(name: str) -> bool:
    n = name.lower()
    if n.endswith(" gym") or n == "elite four":
        return True
    if n.endswith(" space center"):
        return True
    if "hideout" in n:
        return True
    return False


def resolve_sprite(trainer_name: str) -> str:
    lower = trainer_name.lower()
    for key, sprite in SPRITE_BY_NAME.items():
        if re.search(rf"\b{re.escape(key)}\b", lower):
            return f"data/sprites/{sprite}.webp"
    for cls, sprite in sorted(SPRITE_BY_CLASS.items(), key=lambda kv: -len(kv[0])):
        if lower.startswith(cls) or f" {cls} " in f" {lower} ":
            return f"data/sprites/{sprite}.webp"
    return "data/sprites/rs_youngster.webp"


def _trainer_id(name: str, seen: dict[str, int]) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")
    seen[slug] = seen.get(slug, 0) + 1
    n = seen[slug]
    suffix = f"_{n}" if n > 1 else ""
    return f"EK_{slug.upper()}{suffix}"


def _route_name(parent: str, sub_area: str | None) -> tuple[str, str]:
    if not sub_area:
        return parent, ""
    child = f"{parent} {sub_area}"
    return child, parent


def _add_encounter(routes: OrderedDict, parent: str, row: dict) -> None:
    name, derives = _route_name(parent, row["sub_area"])
    bucket = routes.setdefault(name, {"name": name, "derives_from": derives, "order": 0, "by_species": {}})
    if not bucket["derives_from"] and derives:
        bucket["derives_from"] = derives
    key = row["lookup_name"]
    entry = bucket["by_species"].setdefault(key, {
        "name": key,
        "min_level": row["min_level"],
        "max_level": row["max_level"],
        "methods": [],
    })
    entry["min_level"] = min(entry["min_level"], row["min_level"])
    entry["max_level"] = max(entry["max_level"], row["max_level"])
    entry["methods"].append({
        "method": row["method"],
        "rates": {"default": row["rate"]},
        "special": row["special"],
        "special_condition": row["special_condition"],
    })


def _flush_trainer(current: dict | None, trainers: list, seen_ids: dict[str, int]) -> None:
    if not current or not current.get("pokemon"):
        return
    header = current["header"]
    loc_key = current["location_key"]
    loc_title = current["location"]
    trainers.append({
        "id": _trainer_id(header["trainer_name"], seen_ids),
        "trainer_name": header["trainer_name"],
        "trainer_class": header["trainer_name"].split(" ")[0] if header["trainer_name"] else "",
        "sprite": resolve_sprite(header["trainer_name"]),
        "pic": None,
        "location": loc_title,
        "location_key": loc_key,
        "map": None,
        "is_double_battle": header["is_double_battle"],
        "trainer_items": [],
        "ai_flags": header["ai_flags"],
        "starter_filter": header["starter_filter"],
        "fight_label": None,
        "is_post_game": False,
        "is_rematch": False,
        "pokemon": current["pokemon"],
        "battle_order": len(trainers) + 1,
    })


def parse_document(text: str) -> dict:
    lines = text.splitlines()
    locations: list[dict] = []
    loc_seen: set[str] = set()
    routes: OrderedDict[str, dict] = OrderedDict()
    trainers: list[dict] = []
    seen_ids: dict[str, int] = {}
    unparsed: list[tuple[int, str]] = []

    loc_key = ""
    loc_title = ""
    in_trainers = False
    current: dict | None = None

    def start_location(name: str) -> None:
        nonlocal loc_key, loc_title, in_trainers, current
        loc_key = _location_key(name)
        loc_title = _title(loc_key)
        in_trainers = False
        current = None
        if loc_key not in loc_seen:
            loc_seen.add(loc_key)
            locations.append({
                "order": len(locations) + 1,
                "name": loc_key,
                "category": categorize(loc_key),
            })
        else:
            locations.append({
                "order": len(locations) + 1,
                "name": loc_key,
                "category": categorize(loc_key),
            })

    i = 0
    n = len(lines)
    while i < n:
        raw = lines[i]
        s = raw.strip()
        if not s:
            i += 1
            continue

        if HEADER_RE.match(s):
            if i + 2 < n and HEADER_RE.match(lines[i + 2].strip()):
                name = lines[i + 1].strip()
                if name and not HEADER_RE.match(name):
                    _flush_trainer(current, trainers, seen_ids)
                    start_location(name)
                    i += 3
                    continue

        enc = parse_encounter_line(s)
        if enc:
            _flush_trainer(current, trainers, seen_ids)
            current = None
            in_trainers = False
            parent = loc_key or "unknown"
            for row in enc:
                _add_encounter(routes, parent, row)
            i += 1
            continue

        trainer_sep = bool(re.fullmatch(r"-{2,4}", s))
        if TRAINER_START_RE.match(s) or (trainer_sep and in_trainers) or (s == "~" and in_trainers):
            _flush_trainer(current, trainers, seen_ids)
            current = None
            if TRAINER_START_RE.match(s):
                in_trainers = True
            i += 1
            while i < n and (not lines[i].strip() or lines[i].strip().startswith("*")):
                i += 1
            if i >= n:
                break
            name_line = lines[i].strip()
            if not name_line or HEADER_RE.match(name_line) or TRAINER_START_RE.match(name_line):
                continue
            if parse_encounter_line(name_line):
                continue
            if parse_pokemon_line(name_line):
                # stray pokemon with no header; skip rather than invent a trainer
                unparsed.append((i + 1, name_line))
                i += 1
                continue
            if TRAINER_START_RE.match(s) and _is_sub_location(name_line):
                loc_key = _location_key(name_line)
                loc_title = _title(loc_key)
                if loc_key not in loc_seen:
                    loc_seen.add(loc_key)
                    locations.append({
                        "order": len(locations) + 1,
                        "name": loc_key,
                        "category": categorize(loc_key),
                    })
                in_trainers = False
                i += 1
                continue
            header = parse_trainer_header(name_line)
            current = {
                "header": header,
                "location_key": loc_key,
                "location": loc_title,
                "pokemon": [],
            }
            in_trainers = True
            i += 1
            continue

        if s.startswith("*"):
            i += 1
            continue

        if in_trainers or current is not None:
            pkmn = parse_pokemon_line(s)
            if pkmn:
                if current is None:
                    unparsed.append((i + 1, s))
                else:
                    current["pokemon"].append(pkmn)
            elif "Lv." in s:
                unparsed.append((i + 1, s))
            i += 1
            continue

        if "Lv." in s:
            pkmn = parse_pokemon_line(s)
            if pkmn is None:
                unparsed.append((i + 1, s))
        i += 1

    _flush_trainer(current, trainers, seen_ids)

    encounters = []
    for idx, (name, bucket) in enumerate(routes.items()):
        data = []
        for spec in bucket["by_species"].values():
            data.append([
                {"name": spec["name"]},
                {"min_level": spec["min_level"]},
                {"max_level": spec["max_level"]},
                {"game_name": GAME_SLUG},
                {"region_name": REGION_NAME},
                spec["methods"],
            ])
        encounters.append({
            "name": name,
            "derives_from": bucket["derives_from"],
            "order": idx,
            "data": data,
        })

    return {
        "locations": locations,
        "encounters": encounters,
        "trainers": trainers,
        "unparsed_pokemon_lines": unparsed,
    }


def build_gyms(trainers: list[dict]) -> list[dict]:
    gyms = []
    for g in GYM_DEFS:
        leader = None
        for t in trainers:
            low = t["trainer_name"].lower()
            if all(tok in low for tok in g["match"]) and (
                low.startswith("leader") or low.startswith("gym leader")
            ):
                leader = t
                break
        if leader is None:
            raise SystemExit(f"gym {g['gym_number']}: could not find {g['trainer_name']}")
        gyms.append({
            "gym_number": g["gym_number"],
            "location": g["location"],
            "location_key": leader["location_key"] or g["location_key"],
            "trainer_name": g["trainer_name"],
            "leader_trainer_id": leader["id"],
            "badge_name": g["badge_name"],
            "badge_type": g["badge_type"],
            "badge_source": g["badge_source"],
        })
    return gyms


def write_outputs(parsed: dict, meta: dict) -> None:
    LOCATIONS_DIR.mkdir(parents=True, exist_ok=True)
    TRAINERS_DIR.mkdir(parents=True, exist_ok=True)

    loc_out = {
        "game": GAME_TITLE,
        "source": meta["sources"]["mastersheet"],
        "total_locations": len(parsed["locations"]),
        "locations": parsed["locations"],
    }
    enc_out = {
        "game": GAME_SLUG,
        "source": meta["sources"]["mastersheet"],
        "routes": parsed["encounters"],
    }
    tr_out = {
        "game": GAME_SLUG,
        "source": meta["sources"]["mastersheet"],
        "trainers": parsed["trainers"],
    }
    gym_out = {
        "game": GAME_SLUG,
        "notes": "Hoenn badge order. Wallace is gym 8; Juan is a second Sootopolis fight stored as a trainer, not a ninth gym. Tate & Liza are one double battle.",
        "gyms": build_gyms(parsed["trainers"]),
    }
    (LOCATIONS_DIR / "locations_ordered.json").write_text(
        json.dumps(loc_out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    (LOCATIONS_DIR / "location_encounters.json").write_text(
        json.dumps(enc_out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    (TRAINERS_DIR / "trainers.json").write_text(
        json.dumps(tr_out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    (TRAINERS_DIR / "gyms.json").write_text(
        json.dumps(gym_out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )


def default_meta() -> dict:
    return {
        "game": GAME_TITLE,
        "cover_art": "emerald-kaizo.webp",
        "slug": GAME_SLUG,
        "version": "1.0",
        "base_game": "Pokemon Emerald",
        "region": "Hoenn",
        "generation_id": GENERATION_ID,
        "region_id": REGION_ID,
        "version_id": VERSION_ID,
        "starters": STARTERS,
        "species_generation": 3,
        "difficulties": [],
        "sources": {
            "mastersheet": "https://docs.google.com/document/d/1Kp5N3TNFA5bPteFfbTHzn11QXVg4yVqH8HsMOSkefIU/edit",
            "mastersheet_export": "https://docs.google.com/document/d/1Kp5N3TNFA5bPteFfbTHzn11QXVg4yVqH8HsMOSkefIU/export?format=txt",
            "export_date": "2026-09-15",
            "ai_flags": "https://docs.google.com/document/d/1CzTIoDbwdOX2cvQN9yldL7zLXfKQtBy_UWuxccpJnAM/edit",
        },
        "pipeline": [
            "parsers/parse_mastersheet.py",
            "src/backend/populate_emerald_kaizo.py",
        ],
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Parse the Emerald Kaizo mastersheet")
    parser.add_argument("--input", default=str(SOURCE_PATH), help="mastersheet .txt export")
    args = parser.parse_args(argv)
    path = Path(args.input)
    if not path.exists():
        print(f"missing mastersheet: {path}", file=sys.stderr)
        return 1
    text = path.read_text(encoding="utf-8-sig")
    parsed = parse_document(text)
    meta = default_meta()
    (HACK_DIR / "meta.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    write_outputs(parsed, meta)
    print(f"locations: {len(parsed['locations'])}")
    print(f"encounter routes: {len(parsed['encounters'])}")
    print(f"trainers: {len(parsed['trainers'])}")
    print(f"unparsed pokemon lines: {len(parsed['unparsed_pokemon_lines'])}")
    for lineno, line in parsed["unparsed_pokemon_lines"][:20]:
        print(f"  L{lineno}: {line}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
