"""Centralized forms-based Pokemon lookup helpers.

All name-based Pokemon resolution should go through these functions
instead of querying AllPokemon.name directly. This enables matching
against the forms JSON array, which contains all searchable aliases
for a Pokemon (including regional variant base names).
"""
from __future__ import annotations

from collections import defaultdict, deque
from sqlalchemy.orm import Session

try:
    from ..db import models
    from ..db.reference_cache import reference_data
except ImportError:
    from db import models
    from db.reference_cache import reference_data


_FORM_SUFFIXES = (
    "-mega-x", "-mega-y", "-mega",
    "-alola", "-galar", "-hisui", "-paldea",
)


def _extract_form_suffix(pokemon) -> str | None:
    """Extract regional/form suffix from a Pokemon's name.

    Checks for known suffixes like '-alola', '-galar', '-mega-x', etc.
    Longer suffixes are checked first to avoid '-mega' matching '-mega-x'.
    """
    name = getattr(pokemon, "name", None) or ""
    for suffix in _FORM_SUFFIXES:
        if name.endswith(suffix):
            return suffix
    return None


def _disambiguate(candidates: list, name: str):
    """Pick the best match from multiple candidates using forms[0] priority.

    When multiple Pokemon have the same name in their forms array,
    prefer the one where forms[0] matches — that's the canonical form.
    """
    if not candidates:
        return None
    if len(candidates) == 1:
        return candidates[0]
    for c in candidates:
        forms = getattr(c, "forms", None) or []
        if forms and forms[0] == name:
            return c
    return candidates[0]


def find_pokemon_by_form(
    db: Session,
    name: str,
    form_hint: str | None = None,
) -> models.AllPokemon | None:
    """Resolve a single Pokemon by searching the forms JSON array.

    Args:
        db: SQLAlchemy session.
        name: The Pokemon name to search for (lowercase slug).
        form_hint: Optional suffix like "-alola" to try first.
                   Used during evolution to prefer regional variants.

    Returns:
        The matching AllPokemon row, or None.
    """
    name = (name or "").strip().lower()
    if not name:
        return None

    if form_hint:
        hinted_name = f"{name}{form_hint}"
        hinted = _query_forms_contains(db, hinted_name)
        if hinted:
            return _disambiguate(hinted, hinted_name)

    candidates = _query_forms_contains(db, name)
    if candidates:
        return _disambiguate(candidates, name)

    # Last resort: the row's own name.
    return reference_data(db).pokemon_named(name)


def _query_forms_contains(db: Session, name: str) -> list[models.AllPokemon]:
    """AllPokemon rows whose forms array contains the exact string (cached, id order)."""
    return reference_data(db).pokemon_with_form(name)


def search_pokemon_by_forms(
    db: Session,
    query: str,
    limit: int = 10,
) -> list[models.AllPokemon]:
    """Search Pokemon by partial match across all forms entries.

    Returns results ordered alphabetically by name.
    """
    query = (query or "").strip().lower()
    if not query:
        return []

    return reference_data(db).search_pokemon(query, limit)


def build_evolution_families(all_pokemon, owned_names):
    """Return the sorted union of evolution families for the given owned Pokemon.

    all_pokemon: iterable of objects exposing `.name` (str) and
        `.evolution_data` (list of {"evolves_to": {"species": str, ...}} or None).
    owned_names: iterable of species names (any case).

    Edges are undirected: for each Pokemon an edge is added to every species it
    evolves into, so any member of a family resolves to the whole family
    (pre-evolutions and evolutions, transitively, including branches like Eevee).
    Names are compared and returned lowercased. An owned name that does not
    appear in `all_pokemon` is returned as its own singleton family.
    """
    adjacency = _evolution_adjacency(all_pokemon)
    family = set()
    for start in {n.lower() for n in owned_names if n}:
        if start not in family:
            family |= _evolution_component(adjacency, start)
    return sorted(family)


def _evolution_adjacency(all_pokemon) -> dict[str, set[str]]:
    """Undirected species graph: an edge joins each Pokemon to what it evolves into."""
    adjacency = defaultdict(set)
    for mon in all_pokemon:
        name = (mon.name or "").lower()
        if not name:
            continue
        adjacency.setdefault(name, set())
        for evo in (mon.evolution_data or []):
            try:
                child = evo["evolves_to"]["species"].lower()
            except (KeyError, TypeError, AttributeError):
                continue
            adjacency[name].add(child)
            adjacency[child].add(name)
    return adjacency


def _evolution_component(adjacency: dict[str, set[str]], start: str) -> set[str]:
    """Every species reachable from start (its whole family, start included)."""
    seen = {start}
    queue = deque([start])
    while queue:
        for neighbor in adjacency.get(queue.popleft(), ()):
            if neighbor not in seen:
                seen.add(neighbor)
                queue.append(neighbor)
    return seen


def evolution_family_map(all_pokemon, owned_names) -> dict[str, list[str]]:
    """Each owned species (lowercased) -> its own sorted evolution family.

    Same graph as build_evolution_families, kept per Pokemon so the route
    tracker can tell which wild tile a caught evolution came from.

    The graph is built once and each family is walked once. Rebuilding the
    graph per owned species cost about 2 s on a 400-Pokemon run.
    """
    adjacency = _evolution_adjacency(all_pokemon)
    family_of: dict[str, list[str]] = {}
    result: dict[str, list[str]] = {}
    for name in {o.lower() for o in owned_names if o}:
        if name not in family_of:
            members = sorted(_evolution_component(adjacency, name))
            for member in members:
                family_of[member] = members
        result[name] = list(family_of[name])
    return result
