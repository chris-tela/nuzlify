"""Routes reached, worked out from defeated trainers.

Each beaten trainer's met-location (api.trainer_routes) goes through the
location crosswalk to an app route. Locations that cover several app routes
are skipped rather than guessed. Suggestions only: the user confirms
them on the import screen.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass

from pokesave.models import SaveFile
from pokesave.progress import defeated_trainer_ids

from .route_crosswalk import Crosswalk
from .trainer_routes import same_trainer_groups, table_is_partial, trainer_routes, trainer_slugs

SINGLE_KINDS = {"exact", "many_to_one"}


@dataclass(frozen=True)
class InferredRoute:
    slug: str
    defeated: int
    total: int
    cleared: bool
    # Only some of the game's trainers are known (Gen 6), so ``total`` is a
    # lower bound and ``cleared`` is always False.
    partial: bool = False

    def as_dict(self) -> dict:
        return asdict(self)


def _aggregate(table: dict[int, int], defeated: set[int], crosswalk: Crosswalk,
               same: dict[int, int] | None = None) -> list[InferredRoute]:
    slugs: dict[int, str] = {}
    for trainer, location in table.items():
        res = crosswalk.resolve(location)
        if res.kind in SINGLE_KINDS and len(res.slugs) == 1:
            slugs[trainer] = res.slugs[0]
    return _count(slugs, defeated, same)


def _count(slugs: dict[int, str], defeated: set[int],
           same: dict[int, int] | None = None, partial: bool = False) -> list[InferredRoute]:
    """Beaten and total trainers per route, from {trainer: slug}."""
    same = same or {}
    units: dict[str, set[int]] = {}
    beaten_units: dict[str, set[int]] = {}
    for trainer, slug in slugs.items():
        unit = same.get(trainer, trainer)
        units.setdefault(slug, set()).add(unit)
        if trainer in defeated:
            beaten_units.setdefault(slug, set()).add(unit)
    totals = {slug: len(u) for slug, u in units.items()}
    beaten = {slug: len(u) for slug, u in beaten_units.items()}
    # Table order (dict insertion) until the caller sorts by story order.
    return [InferredRoute(slug, beaten[slug], totals[slug], not partial and beaten[slug] == totals[slug], partial)
            for slug in totals if beaten.get(slug)]


def infer_routes(save: SaveFile, version_group: str, crosswalk: Crosswalk | None) -> list[InferredRoute]:
    """Routes with at least one defeated trainer, or [] when the game has no
    trainer flags or tables (Gen 5, Diamond/Pearl). Gen 1, Gen 2 and Gen 6
    tables name the route directly, so they need no crosswalk."""
    defeated = defeated_trainer_ids(save)
    slugs = trainer_slugs(version_group)
    if slugs is not None:
        return _count(slugs, defeated, partial=table_is_partial(version_group)) if defeated else []
    table = trainer_routes(version_group)
    if not defeated or not table or crosswalk is None:
        return []
    return _aggregate(table, defeated, crosswalk, same_trainer_groups(version_group))


def order_inferred(routes: list[InferredRoute], ordered: list[str],
                   parents: dict[str, str] | None = None) -> list[InferredRoute]:
    """Sort into the version's ``locations_ordered`` order; a sub-area sits
    with its parent. Unknown slugs go last, keeping their order."""
    parents = parents or {}
    position: dict[str, int] = {}
    for i, slug in enumerate(ordered):
        position.setdefault(slug, i)

    def key(item: tuple[int, InferredRoute]) -> tuple[int, int, int]:
        i, r = item
        if r.slug in position:
            return (position[r.slug], 0, i)
        if parents.get(r.slug) in position:
            return (position[parents[r.slug]], 1, i)
        return (len(ordered), 0, i)

    return [r for _, r in sorted(enumerate(routes), key=key)]
