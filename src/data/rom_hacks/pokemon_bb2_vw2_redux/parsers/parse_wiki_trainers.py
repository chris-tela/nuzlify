"""Parse wiki trainer markdown into trainer + gym JSON."""
from __future__ import annotations

import os
import re

from redux_common import (
    BOTH_SLUGS,
    SLUG_BB2,
    SLUG_VW2,
    TRAINERS_DIR,
    canonicalize_move,
    dump_json,
    normalize_location,
    parse_mkdocs_nav,
    read_wiki,
    species_display_name,
    species_to_slug,
    title_case,
    wiki_docs_dir,
)

LEVEL_INFO_RE = re.compile(
    r"!!!\s+Level-Info\s*\n\s*(.+)",
    re.I,
)
SHIFT_RE = re.compile(
    r"Levels?\s+(-?\d+)\s+on Easy mode,\s*([+-]?\d+)\s+on Challenge mode",
    re.I,
)
NO_SHIFT_RE = re.compile(r"No level shift", re.I)
TAB_RE = re.compile(r'^===\s+"([^"]+)"\s*$', re.M)
HEADING_RE = re.compile(r"^##\s+(.+?)\s*$", re.M)
BOLD_NAME_RE = re.compile(r"__([^_]+)__")
SPECIES_LINK_RE = re.compile(r"__\[([^\]]+)\]__")
LV_RE = re.compile(r"Lv\.\s*(\d+)", re.I)
MOVE_RE = re.compile(r"^[•\-]\s+(.+)$")
IMG_REF_RE = re.compile(r"!\[\]\[([^\]]+)\]")
FOOTNOTE_RE = re.compile(r"^\[([^\]]+)\]:\s*(.+)$", re.M)
NBSP_RE = re.compile(r"^(?:&nbsp;|\s)*$")

STARTER_TABS = {"snivy": "Snivy", "tepig": "Tepig", "oshawott": "Oshawott"}
DIFF_TABS = {
    "easy and normal mode": "normal",
    "easy and normal": "normal",
    "challenge mode": "challenge",
    "challenge": "challenge",
}
VERSION_TABS = {
    "black": [SLUG_BB2],
    "white": [SLUG_VW2],
    "blaze black 2 redux": [SLUG_BB2],
    "volt white 2 redux": [SLUG_VW2],
}

GYMS = [
    {"gym_number": 1, "location": "Aspertia City", "trainer_name": "Cheren",
     "badge_name": "Basic Badge", "badge_type": "Normal type Pokémon",
     "badge_source": "black-2_1", "match": "cheren"},
    {"gym_number": 2, "location": "Virbank City", "trainer_name": "Roxie",
     "badge_name": "Toxic Badge", "badge_type": "Poison type Pokémon",
     "badge_source": "black-2_2", "match": "roxie"},
    {"gym_number": 3, "location": "Castelia City", "trainer_name": "Burgh",
     "badge_name": "Insect Badge", "badge_type": "Bug type Pokémon",
     "badge_source": "black-2_3", "match": "burgh"},
    {"gym_number": 4, "location": "Nimbasa City", "trainer_name": "Elesa",
     "badge_name": "Bolt Badge", "badge_type": "Electric type Pokémon",
     "badge_source": "black-2_4", "match": "elesa"},
    {"gym_number": 5, "location": "Driftveil City", "trainer_name": "Clay",
     "badge_name": "Quake Badge", "badge_type": "Ground type Pokémon",
     "badge_source": "black-2_5", "match": "clay"},
    {"gym_number": 6, "location": "Mistralton City", "trainer_name": "Skyla",
     "badge_name": "Jet Badge", "badge_type": "Flying type Pokémon",
     "badge_source": "black-2_6", "match": "skyla"},
    {"gym_number": 7, "location": "Opelucid City", "trainer_name": "Drayden",
     "badge_name": "Legend Badge", "badge_type": "Dragon type Pokémon",
     "badge_source": "black-2_7", "match": "drayden"},
    {"gym_number": 8, "location": "Humilau City", "trainer_name": "Marlon",
     "badge_name": "Wave Badge", "badge_type": "Water type Pokémon",
     "badge_source": "black-2_8", "match": "marlon"},
]

SPRITE_STEM_MAP = {
    "youngster": "b2w2_youngster",
    "lass": "b2w2_lass",
    "twins": "b2w2_twins",
    "hiker": "b2w2_hiker",
    "preschooler_male": "b2w2_preschooler_m",
    "preschooler_female": "b2w2_preschooler_m",
    "nursery_aide": "b2w2_nursery_aide",
    "plasma_grunt_male": "b2w2_plasma_grunt_m",
    "plasma_grunt_female": "b2w2_plasma_grunt_m",
    "ranger_male": "b2w2_pok_mon_ranger_m",
    "ranger_female": "b2w2_pok_mon_ranger_m",
    "cheren": "b2w2_cheren",
    "roxie": "b2w2_roxie",
    "burgh": "b2w2_burgh",
    "elesa": "b2w2_elesa",
    "clay": "b2w2_clay",
    "skyla": "b2w2_skyla",
    "drayden": "b2w2_drayden",
    "marlon": "b2w2_marlon",
    "hugh": "b2w2_hugh",
    "bianca": "b2w2_bianca",
    "iris": "b2w2_iris",
    "shauntal": "b2w2_shauntal",
    "marshal": "b2w2_marshal",
    "grimsley": "b2w2_grimsley",
    "caitlin": "b2w2_caitlin",
    "colress": "b2w2_colress",
    "zinzolin": "b2w2_zinzolin",
    "rood": "b2w2_rood",
    "scientist": "b2w2_scientist",
    "worker": "b2w2_worker",
    "ace_trainer": "b2w2_ace_trainer_m",
    "ace_trainer_male": "b2w2_ace_trainer_m",
    "ace_trainer_female": "b2w2_ace_trainer_m",
    "battle_girl": "b2w2_battle_girl",
    "black_belt": "b2w2_black_belt",
    "beauty": "b2w2_beauty",
    "cyclist_male": "b2w2_cyclist_m",
    "cyclist_female": "b2w2_cyclist_m",
    "fisherman": "b2w2_fisherman",
    "gentleman": "b2w2_gentleman",
    "lady": "b2w2_lady",
    "rich_boy": "b2w2_rich_boy",
    "school_kid_male": "b2w2_school_kid_m",
    "school_kid_female": "b2w2_school_kid_m",
    "swimmer_male": "b2w2_swimmer_m",
    "swimmer_female": "b2w2_swimmer_m",
    "veteran": "b2w2_veteran",
    "clerk_male": "b2w2_clerk_m",
    "clerk_female": "b2w2_clerk_m",
    "backers_male": "b2w2_backers_m",
    "backpacker_male": "b2w2_backpacker_m",
    "pokefan_male": "b2w2_pok_fan_m",
    "pokemon_breeder_male": "b2w2_pok_mon_breeder_m",
    "pokemon_ranger_male": "b2w2_pok_mon_ranger_m",
    "parasol_lady": "b2w2_parasol_lady",
    "roughneck": "b2w2_roughneck",
    "hooligans": "b2w2_hooligans",
    "doctor": "b2w2_doctor",
    "nurse": "b2w2_nurse",
    "officer": "b2w2_officer",
    "pilot": "b2w2_pilot",
    "waiter": "b2w2_waiter",
    "waitress": "b2w2_waitress",
    "maid": "b2w2_maid",
    "janitor": "b2w2_janitor",
    "musician": "b2w2_musician",
    "guitarist": "b2w2_guitarist",
    "dancer": "b2w2_dancer",
    "harlequin": "b2w2_harlequin",
    "baker": "b2w2_baker",
    "artist": "b2w2_artist",
    "psychic": "b2w2_psychic",
    "socialite": "b2w2_socialite",
    "depot_agent": "b2w2_depot_agent",
    "biker": "b2w2_biker",
}


def parse_level_info(text: str) -> tuple[int, int]:
    if NO_SHIFT_RE.search(text or ""):
        return 0, 0
    m = SHIFT_RE.search(text or "")
    if not m:
        return 0, 0
    easy = int(m.group(1))
    challenge = int(m.group(2))
    return easy, challenge


def strip_cell(text: str) -> str:
    return (text or "").replace("\u00a0", " ").strip()


def split_table_rows(block: str) -> list[list[str]]:
    rows = []
    for line in block.splitlines():
        line = line.strip()
        if not line.startswith("|"):
            continue
        if re.match(r"^\|\s*:?-+\s*:", line) or re.match(r"^\|[-:\s|]+\|$", line):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if cells and re.search(r"Trainer", cells[0], re.I) and any(re.search(r"Pokémon|Pokemon|&nbsp;", c, re.I) for c in cells[1:]):
            continue
        rows.append(cells)
    return rows


def parse_footnotes(markdown: str) -> dict[str, str]:
    return {m.group(1): m.group(2).strip() for m in FOOTNOTE_RE.finditer(markdown)}


def sprite_from_ref(ref: str | None, footnotes: dict[str, str]) -> str:
    if not ref:
        return "data/sprites/b2w2_youngster.webp"
    target = footnotes.get(ref, ref)
    stem = os.path.splitext(os.path.basename(target))[0].lower()
    stem = re.sub(r"[^a-z0-9]+", "_", stem).strip("_")
    mapped = SPRITE_STEM_MAP.get(stem)
    if mapped:
        return f"data/sprites/{mapped}.webp"
    # try without gender suffix
    for suffix in ("_male", "_female", "_m", "_f"):
        if stem.endswith(suffix):
            mapped = SPRITE_STEM_MAP.get(stem[: -len(suffix)])
            if mapped:
                return f"data/sprites/{mapped}.webp"
    guess = f"b2w2_{stem}"
    return f"data/sprites/{guess}.webp"


def parse_marks(text: str) -> dict:
    return {
        "mandatory": ":exclamation:" in text and ":grey_exclamation:" not in text,
        "optional": ":grey_exclamation:" in text,
        "double": ":two:" in text,
        "triple": ":three:" in text,
        "rotation": ":arrows_counterclockwise:" in text,
        "tag": ":handshake:" in text,
        "cap": ":warning:" in text,
    }


def parse_pokemon_cell(cell: str) -> dict | None:
    raw = cell.replace("<br>", "\n").replace("<br/>", "\n").replace("<br />", "\n")
    raw = re.sub(r"<[^>]+>", "", raw)
    lines = [re.sub(r"\s+", " ", ln).strip() for ln in raw.split("\n")]
    lines = [ln for ln in lines if ln and not NBSP_RE.match(ln) and not ln.startswith("![")]
    if not lines:
        return None
    species_line = None
    for ln in lines:
        m = SPECIES_LINK_RE.search(ln)
        if m:
            species_line = m.group(1)
            break
        m = BOLD_NAME_RE.search(ln)
        if m and not ln.lower().startswith("lv"):
            species_line = m.group(1)
            break
    if not species_line:
        return None
    slug = species_to_slug(species_line)
    if not slug:
        return None
    ability = None
    ability_complete_only = False
    level = None
    item = None
    moves: list[str] = []
    seen_level = False
    for ln in lines:
        if SPECIES_LINK_RE.search(ln) or (BOLD_NAME_RE.search(ln) and not seen_level and level is None and "Lv" not in ln):
            continue
        lv = LV_RE.search(ln)
        if lv:
            level = int(lv.group(1))
            seen_level = True
            continue
        if ln.strip() in {"---", "—", "-"}:
            continue
        if ln.startswith("•") or ln.startswith("- "):
            move = canonicalize_move(re.sub(r"^[•\-]\s*", "", ln).strip())
            if move:
                moves.append(move)
            continue
        if not seen_level and ability is None:
            ability = ln.rstrip("*").strip()
            ability_complete_only = ln.rstrip().endswith("*")
            continue
        if seen_level and item is None and not MOVE_RE.match(ln):
            item = ln.strip()
            if item in {"---", "-", "None", "No Item"}:
                item = None
    if level is None:
        return None
    return {
        "name": species_display_name(species_line),
        "lookup_name": slug,
        "level": level,
        "ability": ability,
        "ability_complete_only": ability_complete_only,
        "item": item,
        "nature": None,
        "moves": moves[:4],
        "ivs": None,
        "evs": None,
        "shiny": False,
        "tera_type": None,
        "moves_default": False,
    }


def parse_trainer_cell(cell: str, footnotes: dict[str, str]) -> dict | None:
    raw = cell.replace("<br>", "\n").replace("<br/>", "\n").replace("<br />", "\n")
    img = IMG_REF_RE.search(raw)
    text = re.sub(r"<[^>]+>", "", raw)
    names = BOLD_NAME_RE.findall(text)
    if not names:
        return None
    trainer_name = names[0].strip()
    trainer_name = re.sub(r"\s+", " ", trainer_name)
    marks = parse_marks(text)
    extra = [n.strip() for n in names[1:] if n.strip().lower() not in {"reward"}]
    return {
        "trainer_name": trainer_name,
        "sprite": sprite_from_ref(img.group(1) if img else None, footnotes),
        "marks": marks,
        "notes": extra,
    }


def is_blank_cell(cell: str) -> bool:
    t = strip_cell(cell).replace("<br>", "").replace("&nbsp;", "").strip()
    return t in {"", "nbsp;"}


def parse_tables(block: str, footnotes: dict[str, str]) -> list[dict]:
    trainers: list[dict] = []
    current = None
    for row in split_table_rows(block):
        if not row:
            continue
        first = row[0]
        rest = row[1:]
        if not is_blank_cell(first):
            header = parse_trainer_cell(first, footnotes)
            if header is None:
                continue
            current = {
                **header,
                "pokemon": [],
            }
            trainers.append(current)
        if current is None:
            continue
        for cell in rest:
            if is_blank_cell(cell):
                continue
            mon = parse_pokemon_cell(cell)
            if mon:
                current["pokemon"].append(mon)
    return [t for t in trainers if t["pokemon"]]


def iter_segments(markdown: str):
    """Walk the page yielding (heading, tab, level_info, body)."""
    lines = markdown.splitlines()
    heading = ""
    tab = None
    level_info = "No level shift based on difficulty, levels are as stated."
    buf: list[str] = []

    def flush():
        body = "\n".join(buf)
        if body.strip():
            yield heading, tab, level_info, body

    i = 0
    while i < len(lines):
        line = lines[i]
        if line.startswith("===") and "Show Legend" in line or line.startswith("===") and "Hide Legend" in line:
            i += 1
            continue
        hm = HEADING_RE.match(line)
        if hm:
            yield from flush()
            buf = []
            heading = hm.group(1).strip().rstrip(":")
            tab = None
            i += 1
            continue
        tm = re.match(r'^===\s+"([^"]+)"\s*$', line)
        if tm:
            label = tm.group(1).strip()
            if label.lower() in {"show legend", "hide legend"}:
                i += 1
                continue
            yield from flush()
            buf = []
            tab = label
            i += 1
            continue
        if line.startswith("!!! Level-Info"):
            info_lines = []
            i += 1
            while i < len(lines) and (lines[i].startswith("    ") or lines[i].startswith("\t") or not lines[i].strip()):
                if lines[i].strip():
                    info_lines.append(lines[i].strip())
                i += 1
            level_info = " ".join(info_lines)
            continue
        buf.append(line)
        i += 1
    yield from flush()


def page_location(rel: str, title: str) -> str:
    base = title.split(" - ")[0].split(",")[0]
    base = re.sub(r"\s+and\s+.*gym.*$", "", base, flags=re.I)
    return normalize_location(base) or normalize_location(rel)


_EVENT_ACRONYMS = {"pwt": "PWT", "tm": "TM"}
_SEASON_TAIL = re.compile(r",\s*in\s+(spring|summer|autumn|winter)\s*$", re.I)
_DEFEATING = re.compile(r"^after defeating\s+([^,]+)", re.I)
_SURF_WATERFALL = re.compile(r"^after surf and waterfall are obtained", re.I)
_SURF_ONLY = re.compile(r"^accessible after surf is obtained", re.I)
_CLEARED_OR_DEFEATED = re.compile(
    r"^after (?:the )?(.+?) (?:has|have) been (defeated|cleared)"
    r"(?: and (?:the )?(.+?) (?:has|have) been (defeated|cleared))?$",
    re.I,
)


def _event_title(raw: str) -> str:
    words = []
    for word in re.sub(r"^(the)\s+", "", raw.strip(), flags=re.I).split():
        words.append(_EVENT_ACRONYMS.get(word.lower(), word[:1].upper() + word[1:]))
    return " ".join(words)


def _join_event_names(raw: str) -> str:
    parts = re.split(r"\s+and\s+(?:the\s+)?", raw.strip(), flags=re.I)
    return " + ".join(_event_title(p) for p in parts if p.strip())


def visit_suffix(heading: str | None) -> str | None:
    """Turn 'After Roxie has been defeated' into 'Post Roxie'. None = no suffix."""
    if not heading:
        return None
    h = heading.strip().rstrip(":").strip()
    hl = h.lower()
    if not hl or hl == "first visit":
        return None
    if "gym" in hl or "trainer school" in hl:
        return None

    season = None
    season_m = _SEASON_TAIL.search(h)
    if season_m:
        season = season_m.group(1).title()
        h = h[: season_m.start()].strip()
        hl = h.lower()

    suffix = None
    m = _DEFEATING.match(hl)
    if m:
        suffix = f"Post {_event_title(m.group(1))}"
    elif _SURF_ONLY.match(hl):
        suffix = "Surf"
    elif _SURF_WATERFALL.match(hl):
        suffix = "Surf + Waterfall"
    else:
        m = _CLEARED_OR_DEFEATED.match(hl)
        if m:
            names = [_join_event_names(m.group(1))]
            if m.group(3):
                names.append(_join_event_names(m.group(3)))
            suffix = "Post " + " + ".join(names)

    if suffix and season:
        suffix = f"{suffix} ({season})"
    return suffix


def display_location(location_key: str, heading: str | None) -> str:
    base = title_case(location_key)
    suffix = visit_suffix(heading)
    if suffix:
        return f"{base} | {suffix}"
    return base


def trainer_files() -> list[tuple[str, str, bool]]:
    mkdocs = os.path.join(os.path.dirname(wiki_docs_dir()), "mkdocs.yml")
    with open(mkdocs, encoding="utf-8") as f:
        text = f.read()
    items = parse_mkdocs_nav(text, "Trainer Information")
    out = []
    for title, rel in items:
        if rel.startswith("trainers/") or rel.startswith("postgame/"):
            out.append((title, rel, rel.startswith("postgame/")))
    return out


def build_trainer_record(parsed, *, location, location_key, section, tab, shifts, game_names,
                         is_post_game, battle_order, source_page) -> dict | None:
    if not parsed["pokemon"]:
        return None
    tab_l = (tab or "").strip().lower()
    difficulty = DIFF_TABS.get(tab_l)
    starter = STARTER_TABS.get(tab_l)
    if tab_l in VERSION_TABS:
        game_names = VERSION_TABS[tab_l]
    marks = parsed["marks"]
    if marks.get("tag"):
        # NPC ally side of a tag battle; skip like RenPlat pink partners.
        return None
    easy_shift, challenge_shift = shifts
    name = parsed["trainer_name"]
    is_double = marks["double"] or marks["triple"] or "twins" in name.lower()
    return {
        "trainer_name": name,
        "trainer_class": name.split(" ")[0] if " " in name else name,
        "sprite": parsed["sprite"],
        "location": display_location(location_key, section),
        "location_key": location_key,
        "section": section,
        "is_double_battle": is_double,
        "game_names": list(game_names),
        "starter_filter": starter,
        "difficulty": difficulty or "normal",
        "has_unique_challenge": difficulty == "challenge",
        "level_shift_easy": easy_shift,
        "level_shift_challenge": challenge_shift,
        "mandatory": marks["mandatory"] or (not marks["optional"]),
        "optional": marks["optional"],
        "is_post_game": is_post_game,
        "is_rematch": False,
        "battle_order": battle_order,
        "source_page": source_page,
        "pokemon": parsed["pokemon"],
    }


def parse_page(rel: str, title: str, is_post_game: bool, start_order: int) -> list[dict]:
    md = read_wiki(rel)
    footnotes = parse_footnotes(md)
    location_key = page_location(rel, title)
    trainers: list[dict] = []
    order = start_order
    for heading, tab, level_info, body in iter_segments(md):
        shifts = parse_level_info(level_info)
        for parsed in parse_tables(body, footnotes):
            rec = build_trainer_record(
                parsed,
                location=title,
                location_key=location_key,
                section=heading,
                tab=tab,
                shifts=shifts,
                game_names=BOTH_SLUGS,
                is_post_game=is_post_game,
                battle_order=order,
                source_page=rel,
            )
            if rec:
                rec["id"] = f"RX_{order}"
                trainers.append(rec)
                order += 1
    return trainers


_IDENTITY_PREFIXES = (
    "leader ",
    "gym leader ",
    "elite four ",
    "champion ",
    "pkmn trainer ",
    "pokemon trainer ",
    "pokémon trainer ",
)


def trainer_identity(name: str) -> str:
    n = name.lower().strip()
    n = re.sub(r"\s*\(rematch\)\s*$", "", n)
    for prefix in _IDENTITY_PREFIXES:
        if n.startswith(prefix):
            n = n[len(prefix):]
            break
    return n.strip()


def label_rematches(trainers: list[dict]) -> None:
    """Mark post-game repeats of a story fight, same idea as Renegade Platinum.

    Gym-leader rematch pages, postgame E4/Iris, Hugh, Colress, etc. get
    ``(Rematch)`` on the name. First-time postgame fights (Red, Steven, N) do not.
    """
    story_idents = {
        trainer_identity(t["trainer_name"])
        for t in trainers
        if not t.get("is_post_game")
    }
    for t in trainers:
        ident = trainer_identity(t["trainer_name"])
        page = (t.get("source_page") or "").lower()
        section = (t.get("section") or "").lower()
        is_rematch = False
        if "rematch" in page or "rematch" in section:
            is_rematch = True
        elif t.get("is_post_game") and ident in story_idents:
            is_rematch = True
        t["is_rematch"] = is_rematch
        if is_rematch and "(Rematch)" not in t["trainer_name"]:
            t["trainer_name"] = f"{t['trainer_name']} (Rematch)"


def mark_challenge_pairs(trainers: list[dict]) -> None:
    """If a normal trainer has a challenge twin, don't synthesize Challenge from shift."""
    index = {}
    for t in trainers:
        key = (t["location_key"], t["trainer_name"].lower(), t.get("starter_filter"), t.get("section"))
        index.setdefault(key, []).append(t)
    for group in index.values():
        diffs = {x["difficulty"] for x in group}
        if "normal" in diffs and "challenge" in diffs:
            for x in group:
                if x["difficulty"] == "normal":
                    x["has_unique_challenge"] = True


def assign_boss_ivs(trainers: list[dict]) -> None:
    boss_needles = (
        "ghetsis", "colress", "hugh", "iris", "cheren", "roxie", "burgh",
        "elesa", "clay", "skyla", "drayden", "marlon", "zinzolin", "rood",
        "shauntal", "marshal", "grimsley", "caitlin", "n",
    )
    for t in trainers:
        name = t["trainer_name"].lower()
        tokens = set(re.findall(r"[a-z0-9]+", name))
        important = "leader" in name or any(n in tokens for n in boss_needles)
        ivs = {"hp": 31, "at": 31, "df": 31, "sa": 31, "sd": 31, "sp": 31} if important else None
        for p in t["pokemon"]:
            p["ivs"] = ivs


def build_gyms(trainers: list[dict]) -> list[dict]:
    gyms = []
    for spec in GYMS:
        matches = [
            t for t in trainers
            if not t.get("is_rematch")
            and spec["match"] in t["trainer_name"].lower()
            and "leader" in t["trainer_name"].lower()
        ]
        if not matches:
            matches = [t for t in trainers if t["trainer_name"].lower().endswith(spec["match"])]
        by_diff: dict[str, dict] = {}
        for t in matches:
            by_diff.setdefault(t["difficulty"], t)
        for diff, t in by_diff.items():
            gyms.append({
                "gym_number": spec["gym_number"],
                "location": spec["location"],
                "location_key": t["location_key"],
                "trainer_name": spec["trainer_name"],
                "leader_trainer_id": t["id"],
                "badge_name": spec["badge_name"],
                "badge_type": spec["badge_type"],
                "badge_source": spec["badge_source"],
                "difficulty": diff,
            })
    return gyms


def main() -> None:
    all_trainers: list[dict] = []
    order = 1
    for title, rel, post in trainer_files():
        page = parse_page(rel, title, post, order)
        if page:
            order = page[-1]["battle_order"] + 1
            all_trainers.extend(page)
    label_rematches(all_trainers)
    mark_challenge_pairs(all_trainers)
    assign_boss_ivs(all_trainers)
    gyms = build_gyms(all_trainers)
    dump_json(os.path.join(TRAINERS_DIR, "trainers.json"), {
        "game": "blaze-black-2-redux / volt-white-2-redux",
        "source": "wiki docs/trainers and docs/postgame",
        "trainers": all_trainers,
    })
    dump_json(os.path.join(TRAINERS_DIR, "gyms.json"), {
        "game": "blaze-black-2-redux / volt-white-2-redux",
        "notes": "Unova B2 gyms. Badge art reused from Black 2. One row per difficulty.",
        "gyms": gyms,
    })
    print(f"wrote {len(all_trainers)} trainers, {len(gyms)} gym rows")


if __name__ == "__main__":
    main()
