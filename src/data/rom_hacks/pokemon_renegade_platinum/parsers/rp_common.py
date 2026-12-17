"""Shared constants and naming rules for the Renegade Platinum parsers."""
from __future__ import annotations

import json
import os
import re
import unicodedata
from datetime import date, datetime

HACK_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE_DIR = os.path.join(HACK_DIR, "source")
LOCATIONS_DIR = os.path.join(HACK_DIR, "locations")
TRAINERS_DIR = os.path.join(HACK_DIR, "trainers")
SPECIES_DIR = os.path.join(HACK_DIR, "species")

GAME_SLUG = "renegade-platinum"
GAME_TITLE = "Pokemon Renegade Platinum"
REGION_NAME = "sinnoh"
GENERATION_ID = 12
REGION_ID = 13
VERSION_ID = 102
SPECIES_GENERATION = 7
STARTERS = ["turtwig", "chimchar", "piplup"]
DEFAULT_VARIANT = "complete"

STARTER_LETTERS = {"T": "Turtwig", "C": "Chimchar", "P": "Piplup"}
STARTER_BY_NAME = {
    "turtwig": "Turtwig",
    "chimchar": "Chimchar",
    "piplup": "Piplup",
}

_INVISIBLE = dict.fromkeys(map(ord, "\u200e\u200f\u200b\u200c\u200d\u00a0\u180e\ufeff\u202a\u202c\u17b5\u17b4"), None)

_SPECIES_ALIASES = {
    "nidoran-m": "nidoran-m",
    "nidoran-f": "nidoran-f",
    "farfetchd": "farfetchd",
    "mr-mime": "mr-mime",
    "mime-jr": "mime-jr",
    "porygon-z": "porygon-z",
    "ho-oh": "ho-oh",
    "flabebe": "flabebe",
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
    text = re.sub(r"\s*\(!\)\s*", "", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def clean_item(raw) -> str | None:
    text = clean_label(raw)
    if not text or text in {"-", "No Item", "None"}:
        return None
    return text


def species_to_slug(raw) -> str | None:
    text = clean_label(raw)
    if not text or text == "-":
        return None
    text = re.sub(r"^#\d+\s*", "", text)
    text = text.replace("♀", " f").replace("♂", " m")
    text = text.replace("’", "'").replace("`", "'")
    lower = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    lower = lower.lower().strip()
    if lower in {"nidoran m", "nidoran-m", "nidoran♂"}:
        return "nidoran-m"
    if lower in {"nidoran f", "nidoran-f", "nidoran♀"}:
        return "nidoran-f"
    if "farfetch" in lower:
        return "farfetchd"
    # Rotom appliances: "Rotom (Wash)" / "Rotom-Wash"
    rotom = re.match(r"rotom[\s(-]+(heat|wash|frost|fan|mow)", lower)
    if rotom:
        return f"rotom-{rotom.group(1)}"
    if lower in {"mr. mime", "mr mime", "mr-mime"}:
        return "mr-mime"
    if lower in {"mime jr.", "mime jr", "mime-jr"}:
        return "mime-jr"
    if lower in {"porygon-z", "porygon z", "porygonz"}:
        return "porygon-z"
    if lower in {"ho-oh", "ho oh", "hooh"}:
        return "ho-oh"
    if "flabebe" in lower or "flab" in lower:
        return "flabebe"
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
    text = text.replace("~", " ")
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


# Platinum walkthrough parents. Floors/sides become derived children; the
# parent is what locations_ordered emits (Oreburgh Mine, not 1F and B1F).
DUNGEON_PARENTS = (
    "oreburgh mine",
    "oreburgh gate",
    "wayward cave",
    "mt coronet",
    "iron island",
    "victory road",
    "great marsh",
    "stark mountain",
    "snowpoint temple",
    "solaceon ruins",
    "turnback cave",
    "lost tower",
    "old chateau",
    "eterna forest",
)

# Pastebin labels a single table with extra words. Store it on the parent
# itself rather than a one-item dropdown.
AREA_NAME_ALIASES = {
    "wayward cave both": "wayward cave",
    "old chateau all rooms": "old chateau",
}

_FLOOR_OR_SIDE = re.compile(
    r"^(b?\d+f|outside|interior|inside|south|north|east|west|both)$"
)


def canonical_location(name: str) -> str:
    return AREA_NAME_ALIASES.get(name, name)


def derives_from(name: str) -> str:
    """Parent location for floors / sub-areas, matching Platinum condensation.

    Prefixes are checked before trailing-token stripping so names like
    ``iron island inside b2f b3f`` become ``iron island``, not
    ``iron island inside b2f``.
    """
    name = canonical_location(name)
    for parent in sorted(DUNGEON_PARENTS, key=len, reverse=True):
        if name.startswith(parent + " "):
            return parent
    parts = name.split()
    if parts and parts[0] == "route" and len(parts) >= 2 and parts[1].isdigit() and len(parts) > 2:
        return f"route {parts[1]}"
    stripped = list(parts)
    while len(stripped) > 1 and _FLOOR_OR_SIDE.fullmatch(stripped[-1]):
        stripped.pop()
    parent = " ".join(stripped)
    if parent and parent != name:
        return parent
    return ""


def walkthrough_name(name: str) -> str:
    """locations_ordered name: the Platinum parent, or the area itself."""
    name = canonical_location(name)
    return derives_from(name) or name


def level_range_from_cell(value) -> tuple[int, int] | None:
    """Excel date cells store 4-5 as 2025-05-04 (day-month)."""
    if value is None:
        return None
    if isinstance(value, datetime):
        return (value.day, value.month)
    if isinstance(value, date):
        return (value.day, value.month)
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        n = int(value)
        return (n, n)
    text = str(value).strip()
    if not text or text == "-":
        return None
    m = re.fullmatch(r"(\d+)\s*-\s*(\d+)", text)
    if m:
        return (int(m.group(1)), int(m.group(2)))
    if re.fullmatch(r"\d+", text):
        n = int(text)
        return (n, n)
    return None


def collapse_time_rates(morning: int, day: int, night: int) -> dict[str, int]:
    if morning == day == night:
        return {"default": morning} if morning else {}
    if morning == day:
        out = {}
        if day:
            out["time-day"] = day
        if night:
            out["time-night"] = night
        return out
    out = {}
    if morning:
        out["time-morning"] = morning
    if day:
        out["time-day"] = day
    if night:
        out["time-night"] = night
    return out


def parse_trainer_header(raw) -> tuple[str | None, str | None]:
    text = clean_label(raw)
    m = re.fullmatch(r"(.+?)\s*\[(\d+)\]", text)
    if not m:
        return None, None
    name = m.group(1).strip()
    name = " ".join(w[:1].upper() + w[1:].lower() if w.lower() != "pkmn" else "PKMN" for w in name.split())
    # Keep common all-caps tokens readable.
    name = name.replace("Pkmn", "PKMN")
    return name, m.group(2)


def starter_from_letter(letter: str) -> str | None:
    return STARTER_LETTERS.get(letter.strip().upper())


def starter_from_note(raw) -> str | None:
    text = clean_label(raw).lower()
    m = re.search(r"if you chose\s+(turtwig|chimchar|piplup)", text)
    if m:
        return STARTER_BY_NAME[m.group(1)]
    m = re.search(r"\(([tcp])\)", text)
    if m:
        return starter_from_letter(m.group(1))
    return None


def title_case(name: str) -> str:
    return " ".join(w[:1].upper() + w[1:] for w in name.split())
