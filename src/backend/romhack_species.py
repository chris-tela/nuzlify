"""Hack-scoped species overlays (Renegade Platinum / BB2 VW2 Redux Complete).

Classic / Complete is a species patch, not a trainer-difficulty fork.
Complete rows overlay types, abilities, BST and evolutions on top of AllPokemon.
Classic uses the hack's mechanics generation past_* data with no overlay.
"""
from __future__ import annotations

import copy
import json
from functools import lru_cache
from types import SimpleNamespace

try:
    from . import romhack_meta
except ImportError:  # imported as a top-level module (populate scripts, tests)
    import romhack_meta

# Read from each hack's meta.json ("variants", "default_variant"): a hack with
# a Complete variant keeps its overlay at species/complete_overlay.json.
OVERLAY_FILES = romhack_meta.overlay_files()

# Tracker generation_id for a hack is a catalog key (Unbound=10, HnS=11).
# Damage calc, past_types, and past_base_stats need the mechanics generation,
# which each hack's meta.json gives as "species_generation". The frontend reads
# the same field (src/frontend/src/utils/romhackMeta.ts).
SPECIES_GENERATION = romhack_meta.species_generations()

DEFAULT_VARIANT = romhack_meta.default_variants()

STAT_KEYS = (
    "base_hp", "base_attack", "base_defense",
    "base_special_attack", "base_special_defense", "base_speed",
)


@lru_cache(maxsize=8)
def _complete_overlay(game_name: str) -> dict[str, dict]:
    path = OVERLAY_FILES.get(game_name)
    if not path or not path.exists():
        return {}
    data = json.loads(path.read_text(encoding="utf-8"))
    by_slug = {}
    for row in data.get("pokemon", []):
        slug = (row.get("slug") or "").lower()
        if slug:
            by_slug[slug] = row
        poke_id = row.get("poke_id") or row.get("dex")
        if poke_id is not None:
            by_slug[str(poke_id)] = row
    return by_slug


def species_generation_for(game_name: str | None, fallback: int | None = None) -> int:
    if game_name:
        mapped = SPECIES_GENERATION.get(game_name.lower())
        if mapped:
            return mapped
    if fallback and 1 <= fallback <= 9:
        return fallback
    return fallback or 7


def variant_for(game_file) -> str:
    game_name = getattr(game_file, "game_name", "") or ""
    stored = getattr(game_file, "romhack_variant", None)
    if stored:
        return str(stored).lower()
    return DEFAULT_VARIANT.get(game_name.lower(), "complete")


def overlay_row(game_name: str | None, variant: str | None, slug: str | None = None,
                poke_id: int | None = None) -> dict | None:
    if not game_name:
        return None
    key = game_name.lower()
    if key not in OVERLAY_FILES:
        return None
    if (variant or DEFAULT_VARIANT.get(key, "complete")) != "complete":
        return None
    index = _complete_overlay(key)
    if slug and slug.lower() in index:
        return index[slug.lower()]
    if poke_id is not None and str(poke_id) in index:
        return index[str(poke_id)]
    return None


def resolve_types(pokemon, game_name: str | None, variant: str | None, generation: int) -> list:
    row = overlay_row(game_name, variant, getattr(pokemon, "name", None), getattr(pokemon, "poke_id", None))
    if row and row.get("types"):
        return list(row["types"])
    types = list(pokemon.types or [])
    past = getattr(pokemon, "past_types", None) or {}
    past_gen = past.get("generation") if isinstance(past, dict) else None
    if past_gen is not None and generation <= int(past_gen):
        return list(past.get("past_types") or types)
    return types


def resolve_abilities(pokemon, game_name: str | None, variant: str | None) -> list:
    row = overlay_row(game_name, variant, getattr(pokemon, "name", None), getattr(pokemon, "poke_id", None))
    if row and row.get("abilities"):
        return list(row["abilities"])
    return list(pokemon.abilities or [])


def resolve_evolutions(pokemon, game_name: str | None, variant: str | None) -> list | None:
    """A copy of the evolutions, in the hack's version when its overlay lists them."""
    row = overlay_row(game_name, variant, getattr(pokemon, "name", None), getattr(pokemon, "poke_id", None))
    if row and row.get("evolution_data") is not None:
        return copy.deepcopy(row["evolution_data"])
    return copy.deepcopy(pokemon.evolution_data)


def overlay_base_stats(pokemon, game_name: str | None, variant: str | None) -> dict | None:
    """Return Complete BST overrides, or None to use the generation path."""
    row = overlay_row(game_name, variant, getattr(pokemon, "name", None), getattr(pokemon, "poke_id", None))
    if not row:
        return None
    if not any(k in row for k in STAT_KEYS):
        return None
    return {
        "hp": row.get("base_hp", pokemon.base_hp),
        "attack": row.get("base_attack", pokemon.base_attack),
        "defense": row.get("base_defense", pokemon.base_defense),
        "special_attack": row.get("base_special_attack", pokemon.base_special_attack),
        "special_defense": row.get("base_special_defense", pokemon.base_special_defense),
        "speed": row.get("base_speed", pokemon.base_speed),
    }


def patched_pokemon(pokemon, overlay: dict | None):
    """Shallow copy of an AllPokemon-like object with overlay BST/types/abilities/evolutions."""
    if not overlay:
        return pokemon
    ns = SimpleNamespace(
        poke_id=pokemon.poke_id,
        name=pokemon.name,
        types=overlay.get("types", pokemon.types),
        past_types=pokemon.past_types,
        abilities=overlay.get("abilities", pokemon.abilities),
        base_hp=overlay.get("base_hp", pokemon.base_hp),
        base_attack=overlay.get("base_attack", pokemon.base_attack),
        base_defense=overlay.get("base_defense", pokemon.base_defense),
        base_special_attack=overlay.get("base_special_attack", pokemon.base_special_attack),
        base_special_defense=overlay.get("base_special_defense", pokemon.base_special_defense),
        base_speed=overlay.get("base_speed", pokemon.base_speed),
        past_base_stats=None if any(k in overlay for k in STAT_KEYS) else getattr(pokemon, "past_base_stats", None),
        weight=getattr(pokemon, "weight", 0),
        evolution_data=overlay.get("evolution_data", getattr(pokemon, "evolution_data", None)),
    )
    return ns
