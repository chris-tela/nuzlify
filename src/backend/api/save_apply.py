"""Pure helpers for applying a confirmed save import."""
from __future__ import annotations

import re

from .save_merge import IncomingMon

DEATH_BOX_WORDS = re.compile(r"DEAD|RIP|GRAVE|DEATH|FAINT", re.IGNORECASE)


def apply_route_progress(
    existing: list[str],
    confirmed_slugs: list[str],
    ordered: list[str],
    parents: dict[str, str] | None = None,
) -> list[str]:
    """``existing`` plus each confirmed route not already in it, in story order.

    Never removes. A route listed twice in ``ordered`` (a revisit) is only
    added once by an import; the user marks revisits. A sub-area route that
    isn't in ``ordered`` (``parents`` maps it to its parent) is added after
    its parent, and the parent is added too if missing.
    """
    parents = parents or {}
    position = {}
    for i, slug in enumerate(ordered):
        position.setdefault(slug, i)

    def sort_key(slug: str) -> tuple[int, int]:
        if slug in position:
            return (position[slug], 0)
        parent = parents.get(slug)
        return (position.get(parent, len(ordered)), 1)

    out = list(existing)
    have = set(out)
    for slug in sorted(dict.fromkeys(confirmed_slugs), key=sort_key):
        parent = parents.get(slug)
        if slug not in position and parent and parent not in have:
            out.append(parent)
            have.add(parent)
        if slug not in have:
            out.append(slug)
            have.add(slug)
    return out


def rows_in_death_boxes(incoming: list[IncomingMon], boxes: set[int]) -> set[str]:
    """Save keys of the Pokémon stored in one of the death boxes."""
    return {
        m.save_key for m in incoming
        if m.save_key is not None
        and m.preview.get("save_storage") == "box"
        and m.preview.get("save_box") in boxes
    }


def suggest_death_boxes(box_names: dict[int, str]) -> set[int]:
    """Boxes whose name suggests a graveyard (DEAD, RIP, GRAVE, ...)."""
    return {i for i, name in box_names.items() if name and DEATH_BOX_WORDS.search(name)}


def moved_out_of_death_box(previous: dict[str, int | None], incoming: list[IncomingMon],
                           boxes: set[int]) -> set[str]:
    """Keys that were in a death box last import and aren't now.

    ``previous`` maps save key to the box it was in at the last import (None
    for the party). These are listed for the user; nothing is changed.
    """
    was_dead = {k for k, box in previous.items() if box in boxes}
    now_dead = rows_in_death_boxes(incoming, boxes)
    present = {m.save_key for m in incoming if m.save_key is not None}
    return (was_dead & present) - now_dead
