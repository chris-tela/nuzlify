"""Shared constants and naming rules for the Pokémon Run & Bun parsers.

Every parser here imports from this module so the slug, the location names and
the species normalisation cannot drift between encounters, trainers and gyms.
"""
from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path

HACK_DIR = Path(__file__).resolve().parent.parent
SOURCE_DIR = HACK_DIR / "source"
LOCATIONS_DIR = HACK_DIR / "locations"
TRAINERS_DIR = HACK_DIR / "trainers"

GAME_SLUG = "run-and-bun"
REGION_NAME = "hoenn"
STARTERS = ["treecko", "torchic", "mudkip"]


def load_meta() -> dict:
    return json.loads((HACK_DIR / "meta.json").read_text(encoding="utf-8"))


# ---------------------------------------------------------------------------
# Species names
# ---------------------------------------------------------------------------
# The docs abbreviate regional forms with a one-letter suffix (Zigzagoon-G,
# Geodude-A, Zorua-H). Deerling/Sawsbuck are the exception: their -A/-S/-W is
# the season (Autumn/Summer/Winter), a cosmetic form the tracker folds into the
# base species, as it does for Shellos-East.
_SUFFIX_REGION = {"a": "alola", "alola": "alola", "alolan": "alola",
                  "g": "galar", "galar": "galar", "galarian": "galar",
                  "h": "hisui", "hisui": "hisui", "hisuian": "hisui"}
_SEASONAL = {"deerling", "sawsbuck"}
_COSMETIC_SUFFIXES = {"shellos": {"east", "west"}, "gastrodon": {"east", "west"}}
# Cosmetic forms with no all_pokemon row of their own (Vivillon patterns, Flabébé
# line flower colours): any suffix folds into the base species.
_COSMETIC_SPECIES = {"vivillon", "flabebe", "floette", "florges"}

# Exact display-name fixes: typos in the docs and forms whose tracker slug is
# not the plain "<species>-<form>" spelling.
_NAME_FIXES = {
    "cyndaquill": "cyndaquil",
    "rowlett": "rowlet",
    "hakomo-o": "hakamo-o",
    "basculin-bs": "basculin-blue-striped",
    "basculin": "basculin-red-striped",
    "indeedee-f": "indeedee-female",
    "meowstic-f": "meowstic-female",
    "enamorus-t": "enamorus-therian",
    "zygarde-10%": "zygarde-10",
    "darmanitan-galar": "darmanitan-galar-standard",
    "farfetchd-g": "farfetchd-galar",
    "mr-mime-g": "mr-mime-galar",
}


def species_slug(name: str) -> str:
    """Docs display name -> tracker species slug (all_pokemon name or form)."""
    text = unicodedata.normalize("NFKC", name).strip()
    text = text.replace("’", "").replace("'", "").replace(".", "").replace(":", "")
    text = text.replace("é", "e").replace("♀", "-f").replace("♂", "-m")
    slug = re.sub(r"\s+", "-", text.lower())
    slug = re.sub(r"-+", "-", slug)
    if slug in _NAME_FIXES:
        return _NAME_FIXES[slug]
    base, _, suffix = slug.partition("-")
    if base in _SEASONAL and suffix in {"a", "s", "w", "autumn", "summer", "winter", "spring"}:
        return base
    if base in _COSMETIC_SUFFIXES and suffix in _COSMETIC_SUFFIXES[base]:
        return base
    if base in _COSMETIC_SPECIES and suffix and suffix != "eternal":
        return base
    if suffix in _SUFFIX_REGION:
        fixed = f"{base}-{_SUFFIX_REGION[suffix]}"
        return _NAME_FIXES.get(fixed, fixed)
    return slug


# ---------------------------------------------------------------------------
# Locations
# ---------------------------------------------------------------------------
# Walkthrough order of the tracker's location list. It follows the column order
# of the official "Pokémon Locations" sheet, which lists places in the order the
# game opens them (encounter levels rise left to right), with the gyms and
# trainer-only towns placed where the "Trainer Battles" splits fight them.
# (name, category)
LOCATIONS_ORDERED: list[tuple[str, str]] = [
    ("littleroot town", "town"),
    ("route 101", "route"),
    ("oldale town", "town"),
    ("route 103", "route"),
    ("route 102", "route"),
    ("petalburg city", "town"),
    ("route 104", "route"),
    ("dewford town", "town"),
    ("route 107", "route"),
    ("route 106", "route"),
    ("granite cave", "dungeon"),
    ("route 109", "route"),
    ("slateport city", "town"),
    ("route 110", "route"),
    ("dewford gym", "gym"),          # Brawly split ends at the museum, then Dewford Gym
    ("petalburg woods", "dungeon"),
    ("rustboro city", "town"),
    ("route 115", "route"),
    ("route 116", "route"),
    ("rustboro gym", "gym"),
    ("rusturf tunnel", "dungeon"),
    ("verdanturf town", "town"),
    ("route 117", "route"),
    ("route 111", "route"),
    ("route 118", "route"),
    ("mauville city", "town"),       # Wattson split: Route 111, Route 110, Mauville (Wally), gym
    ("mauville gym", "gym"),
    ("petalburg gym", "gym"),        # Norman split: Cycling Road rival, Route 103, Petalburg Gym
    ("altering cave", "dungeon"),
    ("mirage tower", "dungeon"),
    ("route 113", "route"),
    ("fallarbor town", "town"),
    ("desert underpass", "dungeon"),
    ("route 114", "route"),
    ("meteor falls", "dungeon"),
    ("route 112", "route"),
    ("fiery path", "dungeon"),
    ("mt. chimney", "dungeon"),
    ("jagged pass", "dungeon"),
    ("lavaridge town", "town"),
    ("lavaridge gym", "gym"),
    ("route 134", "route"),          # surfable from Slateport once Surf is usable (Lv. 50 tables)
    ("new mauville", "dungeon"),
    ("route 105", "route"),
    ("route 108", "route"),
    ("abandoned ship", "dungeon"),
    ("route 119", "route"),
    ("fortree city", "town"),
    ("route 120", "route"),
    ("scorched slab", "dungeon"),
    ("fortree gym", "gym"),
    ("route 121", "route"),
    ("safari zone", "dungeon"),
    ("lilycove city", "town"),
    ("route 122", "route"),
    ("route 123", "route"),
    ("mt. pyre", "dungeon"),
    ("magma hideout", "dungeon"),
    ("aqua hideout", "dungeon"),
    ("route 124", "route"),
    ("mossdeep city", "town"),
    ("mossdeep gym", "gym"),
    ("route 125", "route"),
    ("shoal cave", "dungeon"),
    ("route 127", "route"),
    ("route 126", "route"),
    ("sootopolis city", "town"),
    ("route 128", "route"),
    ("route 129", "route"),
    ("ever grande city", "town"),
    ("seafloor cavern", "dungeon"),
    ("cave of origin", "dungeon"),
    ("route 130", "route"),
    ("route 131", "route"),
    ("pacifidlog town", "town"),
    ("route 132", "route"),
    ("route 133", "route"),
    ("sky pillar", "dungeon"),
    ("sootopolis gym", "gym"),
    ("victory road", "dungeon"),
    ("pokemon league", "dungeon"),
]

# Encounter sheet column header -> (route name, parent location or "").
# Sub-areas become derived routes under their parent, like Emerald Kaizo.
ENCOUNTER_AREAS: dict[str, tuple[str, str]] = {
    "Granite Cave 1F": ("granite cave 1f", "granite cave"),
    "Granite Cave B1F": ("granite cave b1f", "granite cave"),
    "Granite Cave B2F": ("granite cave b2f", "granite cave"),
    "Steven's Room": ("granite cave steven's room", "granite cave"),
    "Mirage Tower 1F": ("mirage tower 1f", "mirage tower"),
    "Mirage Tower 2F": ("mirage tower 2f", "mirage tower"),
    "Mirage Tower 3F": ("mirage tower 3f", "mirage tower"),
    "Mirage Tower 4F": ("mirage tower 4f", "mirage tower"),
    "Meteor Falls 1F1": ("meteor falls 1f room 1", "meteor falls"),
    "Meteor Falls 1F2": ("meteor falls 1f room 2", "meteor falls"),
    "Meteor Falls B1F1": ("meteor falls b1f room 1", "meteor falls"),
    "Meteor Falls B1F2": ("meteor falls b1f room 2", "meteor falls"),
    "New Mauville (Outside)": ("new mauville outside", "new mauville"),
    "New Mauville (Inside)": ("new mauville inside", "new mauville"),
    "Abandoned Ship B1F Rooms": ("abandoned ship", ""),
    "Safari Zone (South)": ("safari zone south", "safari zone"),
    "Safari Zone (Southwest)": ("safari zone southwest", "safari zone"),
    "Safari Zone (Northwest)": ("safari zone northwest", "safari zone"),
    "Safari Zone (North)": ("safari zone north", "safari zone"),
    "Mt. Pyre 1F-2F": ("mt. pyre 1f-2f", "mt. pyre"),
    "Mt. Pyre 3F-4F": ("mt. pyre 3f-4f", "mt. pyre"),
    "Mt. Pyre 5F-6F": ("mt. pyre 5f-6f", "mt. pyre"),
    "Mt. Pyre (Exterior)": ("mt. pyre exterior", "mt. pyre"),
    "Mt. Pyre (Summit)": ("mt. pyre summit", "mt. pyre"),
    "Magma Hideout Room 1": ("magma hideout room 1", "magma hideout"),
    "Magma Hideout Room 2-4": ("magma hideout rooms 2-4", "magma hideout"),
    "Magma Hideout Room 5": ("magma hideout room 5", "magma hideout"),
    "Magma Hideout Room 6-7": ("magma hideout rooms 6-7", "magma hideout"),
    "Aqua Hideout B1F": ("aqua hideout", ""),
    "Shoal Cave (Entrance/Inner)": ("shoal cave entrance and inner room", "shoal cave"),
    "Shoal Cave (Other Rooms)": ("shoal cave other rooms", "shoal cave"),
    "Shoal Cave (Ice Room)": ("shoal cave ice room", "shoal cave"),
    "Seafloor Cavern Entrance": ("seafloor cavern entrance", "seafloor cavern"),
    "Seafloor Cavern Rooms 1-5": ("seafloor cavern rooms 1-5", "seafloor cavern"),
    "Seafloor Cavern Rooms 6-7": ("seafloor cavern rooms 6-7", "seafloor cavern"),
    "Seafloor Cavern Room 8": ("seafloor cavern room 8", "seafloor cavern"),
    "Cave of Origin Entrance/1F": ("cave of origin", ""),
    "Sky Pillar 1F and 3F": ("sky pillar 1f and 3f", "sky pillar"),
    "Sky Pillar 5F": ("sky pillar 5f", "sky pillar"),
    "Victory Road 1F": ("victory road 1f", "victory road"),
    "Victory Road B1F": ("victory road b1f", "victory road"),
    "Victory Road B2F": ("victory road b2f", "victory road"),
}
# Underwater tables hang off the route they are under.
UNDERWATER_AREAS = {"Route 124": ("underwater route 124", "route 124"),
                    "Route 126": ("underwater route 126", "route 126")}

# Trainer sheet location header -> tracker location list entry.
TRAINER_LOCATION_KEYS = {
    "slateport museum": "slateport city",
    "mauville": "mauville city",
    "fallarbor": "fallarbor town",
    "lilycove": "lilycove city",
    "winstrate house": "route 111",
    "seashore house": "route 109",
    "weather institute": "route 119",
    "mossdeep space center": "mossdeep city",
    "pokémon league": "pokemon league",
}


def location_list_names() -> list[str]:
    return [name for name, _ in LOCATIONS_ORDERED]


def title_case(name: str) -> str:
    """Display form of a stored location name: ``mt. pyre`` -> ``Mt. Pyre``."""
    small = {"of", "and"}
    out = []
    for i, w in enumerate(name.split()):
        if i and w in small:
            out.append(w)
        elif re.fullmatch(r"b?\d+f(-\d+f)?", w):
            out.append(w.upper())
        else:
            out.append(w[:1].upper() + w[1:])
    return " ".join(out).replace("Pokemon League", "Pokémon League")
