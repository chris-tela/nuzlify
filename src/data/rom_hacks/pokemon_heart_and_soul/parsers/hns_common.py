"""Shared constants and naming rules for the Heart & Soul parsers.

Every parser in this directory imports from here so the game slug, the
location names and the species normalisation cannot drift between the
encounter, trainer and gym outputs.
"""

from __future__ import annotations

import json
import os
import re

HACK_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE_DIR = os.path.join(HACK_DIR, "source")
LOCATIONS_DIR = os.path.join(HACK_DIR, "locations")
TRAINERS_DIR = os.path.join(HACK_DIR, "trainers")

# Identity of the game inside the tracker. ``GAME_SLUG`` is the
# ``version.version_name`` / ``trainer.game_names`` / ``gym.game_name`` value
# and the key the frontend registers its cover art and grouping under.
GAME_SLUG = "heart-and-soul"
GAME_TITLE = "Pokemon Heart & Soul"
REGION_NAME = "johto"
# Rom hacks get their own generation row so their mechanics are not confused
# with a mainline generation. Unbound took 10 / region 11.
GENERATION_ID = 11
REGION_ID = 12
VERSION_ID = 101
STARTERS = ["chikorita", "cyndaquil", "totodile"]


def load_meta() -> dict:
    with open(os.path.join(HACK_DIR, "meta.json"), encoding="utf-8") as f:
        return json.load(f)


# ---------------------------------------------------------------------------
# Location naming
# ---------------------------------------------------------------------------
# Route names are stored lowercase with spaces, like Unbound ("route 1"), and
# are rendered title-case by the frontend. A location is named after its
# region-map section (the name the game shows in the top-left banner); maps
# that share a section become derived routes named after the map.

_MAPSEC_NAME_OVERRIDES = {
    "alola ocean": "melemele sea",       # the section is literally named MELMELE SEA in-game
    "melemele island": "melemele isle",
    "akala island": "akala isle",
    "ulaula island": "ula ula isle",
    "poni island": "poni isle",
    "ulaula cave": "ula ula cave",
    "ulaula cave 2": "ula ula cave 2",
    "victory road hns": "victory road",
    "rocket hideout hns": "rocket hideout",
    "ss aqua": "s.s. aqua",
}

_MAP_NAME_OVERRIDES = {
    "mahoganytown": "mahogany town",
    "newsinjoh hotsprings": "new sinjoh hot springs",
    "national park normal": "national park",
    "ssaqua": "s.s. aqua",
}


def _humanise(token: str) -> str:
    """``ROUTE29`` -> ``route 29``, ``MT_SILVER_1F`` -> ``mt silver 1f``."""
    text = token.lower().replace("_", " ").strip()
    text = re.sub(r"\broute(\d+)", r"route \1", text)
    return re.sub(r"\s+", " ", text)


def mapsec_to_location(mapsec: str) -> str:
    """Region-map section constant -> location name."""
    name = _humanise(re.sub(r"^MAPSEC_", "", mapsec))
    return _MAPSEC_NAME_OVERRIDES.get(name, name)


def map_to_name(map_id: str) -> str:
    """Map constant -> name of that specific map (used for derived routes)."""
    name = _humanise(re.sub(r"^MAP_", "", re.sub(r"_HNS$", "", map_id)))
    return _MAP_NAME_OVERRIDES.get(name, name)


# Maps whose route name / parent should not follow the section rule. Value is
# (route_name, derives_from). ``derives_from`` of "" means a top-level entry.
ROUTE_OVERRIDES: dict[str, tuple[str, str]] = {
    # The Johto Safari Zone areas all sit under the gate's section.
    "MAP_SAFARI_ZONE_GATE_HNS": ("safari zone gate", ""),
    "MAP_SAFARI_ZONE_TOP_LEFT_HNS": ("safari zone top left", "safari zone"),
    "MAP_SAFARI_ZONE_TOP_MID_HNS": ("safari zone top mid", "safari zone"),
    "MAP_SAFARI_ZONE_TOP_RIGHT_HNS": ("safari zone top right", "safari zone"),
    "MAP_SAFARI_ZONE_LOW_LEFT_HNS": ("safari zone low left", "safari zone"),
    "MAP_SAFARI_ZONE_LOW_MID_HNS": ("safari zone low mid", "safari zone"),
    "MAP_SAFARI_ZONE_LOW_RIGHT_HNS": ("safari zone low right", "safari zone"),
    # Kanto Safari Zone is mapped inside Fuchsia City's section.
    "MAP_FUCHSIA_CITY_SAFARI_ZONE_BEACH_HNS": ("kanto safari zone beach", "kanto safari zone"),
    "MAP_FUCHSIA_CITY_SAFARI_ZONE_BRUSH_HNS": ("kanto safari zone brush", "kanto safari zone"),
    "MAP_FUCHSIA_CITY_SAFARI_ZONE_CAVE_HNS": ("kanto safari zone cave", "kanto safari zone"),
    "MAP_FUCHSIA_CITY_SAFARI_ZONE_MOUNTAIN_HNS": ("kanto safari zone mountain", "kanto safari zone"),
    "MAP_FUCHSIA_CITY_HNS": ("fuchsia city", ""),
    # Cliff Edge Gate and Cliff Cave share one section but are separate stops.
    "MAP_CLIFF_EDGE_GATE_HNS": ("cliff edge gate", ""),
    "MAP_CLIFF_EDGE_CAVE_HNS": ("cliff cave", ""),
    # Cities with a second outdoor map keep the plain name for the main map.
    "MAP_OLIVINE_CITY_HNS": ("olivine city", ""),
    "MAP_VERMILION_CITY_HNS": ("vermilion city", ""),
    "MAP_SINJOH_RUINS_HNS": ("sinjoh ruins", ""),
    "MAP_NATIONAL_PARK_NORMAL_HNS": ("national park", ""),
    "MAP_NATIONAL_PARK_BUG_CONTEST_HNS": ("national park bug contest", "national park"),
    "MAP_NEWSINJOH_HOTSPRINGS_HNS": ("new sinjoh hot springs", "new sinjoh"),
}


def route_name_for_map(map_id: str, mapsec: str, siblings: int) -> tuple[str, str]:
    """(route_name, derives_from) for an encounter map.

    ``siblings`` is how many encounter maps share the section. A lone map
    takes the section's name; one of several is a derived route under it.
    """
    if map_id in ROUTE_OVERRIDES:
        return ROUTE_OVERRIDES[map_id]
    parent = mapsec_to_location(mapsec)
    if siblings <= 1:
        return parent, ""
    own = map_to_name(map_id)
    if own == parent:
        return parent, ""
    return own, parent


# ---------------------------------------------------------------------------
# Species naming
# ---------------------------------------------------------------------------
# Both the encounter tables (SPECIES_* constants) and the trainer file (display
# names) are normalised to the tracker's PokeAPI-style slugs, which is what
# ``all_pokemon.name`` / ``all_pokemon.forms`` hold.

_SPECIES_ALIASES = {
    "nidoran-f": "nidoran-f",
    "nidoran-m": "nidoran-m",
    "mr-mime": "mr-mime",
    "mr-mime-galar": "mr-mime-galar",
    "mr-rime": "mr-rime",
    "mime-jr": "mime-jr",
    "farfetchd": "farfetchd",
    "farfetchd-galar": "farfetchd-galar",
    "sirfetchd": "sirfetchd",
    "porygon-z": "porygon-z",
    "porygon2": "porygon2",
    "ho-oh": "ho-oh",
    "tauros-paldea-combat": "tauros-paldea-combat-breed",
    "tauros-paldea-blaze": "tauros-paldea-blaze-breed",
    "tauros-paldea-aqua": "tauros-paldea-aqua-breed",
    "ursaluna-bloodmoon": "ursaluna-bloodmoon",
    "pikachu-starter": "pikachu-starter",
    "castform-normal": "castform",
    "arceus-normal": "arceus",
    "deoxys-normal": "deoxys-normal",
    "pichu-spiky-eared": "pichu",
    "wooper-paldea": "wooper-paldea",
    "raticate-alola": "raticate-alola",
}

# Every Unown letter/punctuation form is one species to the tracker.
_UNOWN_RE = re.compile(r"^unown(-.*)?$")
_REGIONAL_PREFIX_RE = re.compile(r"^(alolan|galarian|hisuian|paldean)\s+(.+)$")


def species_constant_to_slug(constant: str) -> str | None:
    """``SPECIES_RATTATA_ALOLA`` -> ``rattata-alola``; ``SPECIES_NONE`` -> None."""
    if constant == "SPECIES_NONE":
        return None
    slug = constant.removeprefix("SPECIES_").lower().replace("_", "-")
    slug = _SPECIES_ALIASES.get(slug, slug)
    if _UNOWN_RE.match(slug):
        return "unown"
    return slug


def species_name_to_slug(name: str) -> str:
    """Trainer-file / docs display name -> slug.

    Handles ``Raichu Alola``, ``Raichu-Alola``, ``Alolan Raichu``,
    ``Blastoise (M)``, ``Mr. Mime``, ``Sirfetch'd``, ``Tauros-Paldea-Combat``.
    """
    text = name.strip()
    text = re.sub(r"\s*\((M|F)\)\s*$", "", text)          # gender marker
    text = text.replace("’", "").replace("'", "").replace("�", "")
    text = text.replace(".", "")
    text = text.lower().strip()
    m = _REGIONAL_PREFIX_RE.match(text)
    if m:
        region = {"alolan": "alola", "galarian": "galar", "hisuian": "hisui", "paldean": "paldea"}[m.group(1)]
        text = f"{m.group(2)} {region}"
    slug = re.sub(r"[\s_]+", "-", text)
    slug = re.sub(r"-+", "-", slug)
    slug = _SPECIES_ALIASES.get(slug, slug)
    if _UNOWN_RE.match(slug):
        return "unown"
    return slug


def title_case(name: str) -> str:
    """Display form of a stored location name: ``route 29`` -> ``Route 29``."""
    small = {"of", "the"}
    words = name.split()
    out = []
    for i, w in enumerate(words):
        if i and w in small:
            out.append(w)
        elif re.fullmatch(r"b?\d+f", w):
            out.append(w.upper())
        elif w == "s.s.":
            out.append("S.S.")
        else:
            out.append(w[:1].upper() + w[1:])
    return " ".join(out)
