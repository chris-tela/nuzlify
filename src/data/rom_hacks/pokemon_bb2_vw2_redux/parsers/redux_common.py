"""Shared constants and naming rules for BB2/VW2 Redux parsers."""
from __future__ import annotations

import json
import os
import re
import unicodedata

HACK_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE_DIR = os.path.join(HACK_DIR, "source")
WIKI_DIR = os.path.join(SOURCE_DIR, "wiki")
WIKI_DOCS = os.path.join(WIKI_DIR, "docs")
LOCATIONS_DIR = os.path.join(HACK_DIR, "locations")
TRAINERS_DIR = os.path.join(HACK_DIR, "trainers")
SPECIES_DIR = os.path.join(HACK_DIR, "species")

SLUG_BB2 = "blaze-black-2-redux"
SLUG_VW2 = "volt-white-2-redux"
BOTH_SLUGS = [SLUG_BB2, SLUG_VW2]
REGION_NAME = "unova"
GENERATION_ID = 14
REGION_ID = 15
VERSION_ID_BB2 = 104
VERSION_ID_VW2 = 105
SPECIES_GENERATION = 8
STARTERS = ["snivy", "tepig", "oshawott"]
DEFAULT_VARIANT = "complete"
GAME_VERSION = "1.4.1"

SEASONS = ("spring", "summer", "autumn", "winter")
SEASON_RATE_KEY = {
    "spring": "season-spring",
    "summer": "season-summer",
    "autumn": "season-autumn",
    "winter": "season-winter",
}

METHOD_MAP = {
    "grass": "walk",
    "dark grass (doubles)": "dark-grass",
    "dark grass": "dark-grass",
    "shaking grass": "shaking-grass",
    "surf": "surf",
    "surf, rippling water": "surf-rippling",
    "surf rippling water": "surf-rippling",
    "fish": "super-rod",
    "fish, rippling water": "fish-rippling",
    "fish rippling water": "fish-rippling",
    "hidden grotto": "hidden-grotto",
}

# Wiki is Complete-scraped and often lists one version's exclusive. Pair so the
# other game still gets its counterpart instead of a merged slot.
EXCLUSIVE_PAIRS = {
    "basculin-red-striped": (SLUG_BB2, "basculin-blue-striped", SLUG_VW2),
    "basculin-blue-striped": (SLUG_VW2, "basculin-red-striped", SLUG_BB2),
    "zangoose": (SLUG_BB2, "seviper", SLUG_VW2),
    "seviper": (SLUG_VW2, "zangoose", SLUG_BB2),
    "vullaby": (SLUG_BB2, "rufflet", SLUG_VW2),
    "mandibuzz": (SLUG_BB2, "braviary", SLUG_VW2),
    "rufflet": (SLUG_VW2, "vullaby", SLUG_BB2),
    "braviary": (SLUG_VW2, "mandibuzz", SLUG_BB2),
    "reshiram": (SLUG_BB2, "zekrom", SLUG_VW2),
    "zekrom": (SLUG_VW2, "reshiram", SLUG_BB2),
}

_INVISIBLE = dict.fromkeys(
    map(ord, "\u200e\u200f\u200b\u200c\u200d\u00a0\u180e\ufeff\u202a\u202c\u17b5\u17b4"),
    None,
)

_SPECIES_ALIASES = {
    "basculin-blue": "basculin-blue-striped",
    "basculin-red": "basculin-red-striped",
    "basculin-blue-striped": "basculin-blue-striped",
    "basculin-red-striped": "basculin-red-striped",
    "mimejr": "mime-jr",
    "snubull": "snubbull",
    "grabull": "granbull",
    "treeko": "treecko",
    "porygon": "porygon",
    "rotom-base": "rotom",
}


def load_meta() -> dict:
    with open(os.path.join(HACK_DIR, "meta.json"), encoding="utf-8") as f:
        return json.load(f)


def _strip_invisible(text: str) -> str:
    return text.translate(_INVISIBLE)


def clean_label(raw) -> str:
    if raw is None:
        return ""
    text = _strip_invisible(str(raw)).strip()
    text = text.replace("&nbsp;", " ").replace("&amp;", "&")
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def species_to_slug(raw) -> str | None:
    text = clean_label(raw)
    if not text or text in {"-", "&nbsp;"}:
        return None
    text = re.sub(r"^#\d+\s*", "", text)
    if re.fullmatch(r"\d+", text):
        return None
    text = text.replace("♀", " f").replace("♂", " m")
    text = text.replace("’", "'").replace("`", "'").replace("‘", "'")
    lower = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    lower = lower.lower().strip()
    if lower in {"nidoran m", "nidoran-m", "nidoran♂"}:
        return "nidoran-m"
    if lower in {"nidoran f", "nidoran-f", "nidoran♀"}:
        return "nidoran-f"
    if "farfetch" in lower:
        return "farfetchd"
    if lower in {"mr. mime", "mr mime", "mr-mime"}:
        return "mr-mime"
    if lower in {"mime jr.", "mime jr", "mime-jr", "mimejr"}:
        return "mime-jr"
    if lower in {"porygon-z", "porygon z", "porygonz"}:
        return "porygon-z"
    if lower in {"ho-oh", "ho oh", "hooh"}:
        return "ho-oh"
    if lower.startswith("basculin"):
        if "red" in lower:
            return "basculin-red-striped"
        if "blue" in lower:
            return "basculin-blue-striped"
        return "basculin-red-striped"
    rotom = re.match(r"rotom[\s(-]+(heat|wash|frost|fan|mow)", lower)
    if rotom:
        return f"rotom-{rotom.group(1)}"
    wormadam = re.match(r"wormadam[\s(-]+([pst])", lower)
    if wormadam:
        return {"p": "wormadam-plant", "s": "wormadam-sandy", "t": "wormadam-trash"}[wormadam.group(1)]
    slug = re.sub(r"[.'']", "", lower)
    slug = re.sub(r"[^a-z0-9]+", "-", slug).strip("-")
    return _SPECIES_ALIASES.get(slug, slug) or None


def species_display_name(raw) -> str:
    text = clean_label(raw)
    text = re.sub(r"^#\d+\s*", "", text)
    return text.strip()


def normalize_location(raw) -> str:
    text = clean_label(raw)
    text = text.replace("Pokémon", "Pokemon").replace("POKéMON", "Pokemon")
    text = text.replace("Mt.", "Mt")
    text = text.replace("Giants ", "Giant's ")
    text = text.replace("Adundant", "Abundant")
    text = text.replace(",", " ")
    text = re.sub(r"[()]", " ", text)
    text = re.sub(r"\s+", " ", text).strip().lower()
    return text


def location_category(name: str) -> str:
    if "gym" in name:
        return "gym"
    if name.startswith("route ") or re.search(r"\broute \d", name):
        return "route"
    if name.endswith(" town") or name.endswith(" city"):
        return "town"
    return "dungeon"


def title_case(name: str) -> str:
    return " ".join(w[:1].upper() + w[1:] for w in name.split())


def dump_json(path: str, payload: dict) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=1)


def parse_mkdocs_nav(mkdocs_text: str, section: str) -> list[tuple[str, str]]:
    """Return (title, relpath) entries under a top-level nav section."""
    lines = mkdocs_text.splitlines()
    in_section = False
    items: list[tuple[str, str]] = []
    item_re = re.compile(r"^(\s+)-\s+(.+?):\s+(\S+\.md)\s*$")
    for line in lines:
        if not in_section:
            if re.match(rf"^-\s+{re.escape(section)}\s*:", line):
                in_section = True
            continue
        if line.startswith("- ") and not line.startswith(" "):
            break
        m = item_re.match(line)
        if m:
            items.append((m.group(2).strip(), m.group(3).strip().replace("\\", "/")))
    return items


def wiki_docs_dir() -> str:
    if not os.path.isdir(WIKI_DOCS):
        raise SystemExit(
            f"Wiki checkout missing at {WIKI_DOCS}. Clone "
            "https://github.com/SmilingZero/BlazeBlack2ReduxWiki into source/wiki"
        )
    return WIKI_DOCS


def read_wiki(rel: str) -> str:
    path = os.path.join(wiki_docs_dir(), rel.replace("/", os.sep))
    with open(path, encoding="utf-8") as f:
        return f.read()


# Wiki typos / pre-Gen-6 names → PokeAPI slugs.
MOVE_ALIASES = {
    "faint attack": "feint-attack",
    "sword dance": "swords-dance",
    "scorching sand": "scorching-sands",
    "magic leaf": "magical-leaf",
    "dragon meteor": "draco-meteor",
    "electroball": "electro-ball",
    "accupressure": "acupressure",
    "acid amor": "acid-armor",
    "grasswhistle": "grass-whistle",
    "bonomerang": "bonemerang",
    "dragonbreath": "dragon-breath",
    "sleep power": "sleep-powder",
    "ock slide": "rock-slide",
    "sheel smash": "shell-smash",
    "slee powder": "sleep-powder",
    "stength": "strength",
    "mystic fire": "mystical-fire",
    "v-creat": "v-create",
    "v creat": "v-create",
}


def canonicalize_move(raw: str | None) -> str | None:
    """Map a wiki move label to a display name the moves table can resolve."""
    if raw is None:
        return None
    text = str(raw).strip().strip('"').strip("'").strip("`")
    if not text or text in {"--", "-", "—", "–"} or text.lower() == "grab":
        return None
    key = re.sub(r"\s+", " ", text.lower())
    compact = re.sub(r"[^a-z0-9]+", "", key)
    slug = MOVE_ALIASES.get(key) or MOVE_ALIASES.get(compact)
    if slug:
        if slug == "v-create":
            return "V-Create"
        return slug.replace("-", " ").title()
    return text


def game_names_for_slug(slug: str | None, listed: list[str] | None = None) -> list[str]:
    if listed:
        return list(listed)
    if slug in BOTH_SLUGS:
        return [slug]
    return list(BOTH_SLUGS)
