"""Possible routes for Pokémon from a save with no catch location.

Gen 1 saves don't record where a Pokémon was caught. A Pokémon could have come
from any route where a member of its evolution family appears (Butterfree
counts as Caterpie, Metapod or Butterfree), so each one gets a short list of
those routes. Routes the save shows the player has reached come first.

Pre-filled picks use the nuzlocke rule of one catch per route only to narrow
the guesses; the user can change any of them. Nothing is picked outside the
reached routes.
"""
from __future__ import annotations

import re
from typing import Callable, Iterable

from pokesave.data.families import base_species
from pokesave.data.species import SPECIES_NAMES


def _slug(name: str) -> str:
    name = name.lower().replace("♀", "-f").replace("♂", "-m")
    return re.sub(r"[^a-z0-9-]+", "", name.replace(" ", "-"))


_BY_SLUG = {_slug(n): i for i, n in SPECIES_NAMES.items()}


def species_id(route_species: str) -> int | None:
    """National dex number for a species as the route data names it ("mr-mime")."""
    return _BY_SLUG.get(_slug(route_species))


def family_routes(route_species: dict[str, list[str]], top: Callable[[str], str]) -> dict[int, set[str]]:
    """Base species -> the places (``top`` folds a sub-area onto its place) where
    any member of that family can be met."""
    out: dict[int, set[str]] = {}
    for route, names in route_species.items():
        for name in names:
            sid = species_id(name)
            if sid is not None:
                out.setdefault(base_species(sid), set()).add(top(route))
    return out


def candidate_routes(mons: list[tuple[str, int]], reached: list[str], ordered: list[str],
                     fam: dict[int, set[str]]) -> dict[str, list[str]]:
    """save_key -> possible routes in story order: the reached ones where the
    family appears, or every such route in ``ordered`` when none was reached."""
    story = list(dict.fromkeys(ordered))
    out: dict[str, list[str]] = {}
    for key, species in mons:
        places = fam.get(base_species(species), set())
        out[key] = [s for s in reached if s in places] or [s for s in story if s in places]
    return out


def suggest_picks(cands: dict[str, list[str]], reached: set[str]) -> dict[str, str | None]:
    """A pre-filled route per Pokémon, or None when it's still the user's call.

    A Pokémon whose only remaining reached option is one route gets it, and
    that route is then taken off everyone else's options (one catch per
    route), which can leave others with a single option in turn. A route is
    never picked twice.
    """
    options = {k: [s for s in v if s in reached] for k, v in cands.items()}
    picks: dict[str, str | None] = {k: None for k in cands}
    taken: set[str] = set()
    changed = True
    while changed:
        changed = False
        for key, opts in options.items():
            if picks[key] is not None:
                continue
            left = [s for s in opts if s not in taken]
            if len(left) == 1:
                picks[key] = left[0]
                taken.add(left[0])
                changed = True
    return picks


def no_match_routes(slugs: Iterable[str], fam: dict[int, set[str]], owned_species: Iterable[int]) -> set[str]:
    """The routes in ``slugs`` where no owned Pokémon's family can be met."""
    possible: set[str] = set()
    for species in owned_species:
        possible |= fam.get(base_species(species), set())
    return {s for s in slugs if s not in possible}
