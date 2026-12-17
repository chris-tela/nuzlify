"""Where a beaten gym sits in a version's route order.

The app's ``locations_ordered`` lists most gyms as ``<town>-gym`` slots. A gym
whose slot is missing from a list falls back to its town. HGSS keeps Blaine's slot as ``cinnabar-gym`` although the Gym row says
Seafoam Islands.
"""
from __future__ import annotations

import re

ALIASES = {"Seafoam Islands": "cinnabar-gym"}
_SUFFIX = re.compile(r"\s+(City|Town|Island|Village)$")


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9é]+", "-", text.strip().lower()).strip("-")


def gym_slot(location: str, ordered: list[str]) -> str | None:
    """The route slug a gym in ``location`` takes in ``ordered``, or None."""
    present = set(ordered)
    for slug in (_slug(_SUFFIX.sub("", location)) + "-gym", ALIASES.get(location), _slug(location)):
        if slug and slug in present:
            return slug
    return None
