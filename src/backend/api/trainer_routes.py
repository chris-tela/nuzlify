"""Trainer -> met-location tables.

Generated from pret decompilations by scripts/gen_trainer_routes.py. A
location is a met-location ID, so the location crosswalk turns it into app
route slugs.
"""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

TRAINER_ROUTES_DIR = Path(__file__).resolve().parents[1] / "data" / "trainer_routes"


@lru_cache(maxsize=None)
def trainer_routes(version_group: str) -> dict[int, int] | None:
    """{trainer ID: met-location ID} for a version group, or None if there is
    no table for it (Diamond/Pearl, Gen 5, Gold/Silver and Gen 6: L11-L13;
    Gen 1 has trainer_slugs instead)."""
    path = TRAINER_ROUTES_DIR / f"{version_group}.json"
    if not path.exists():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    if "trainers" not in data:
        return None
    return {int(t): int(loc) for t, loc in data["trainers"].items()}


@lru_cache(maxsize=None)
def trainer_slugs(version_group: str) -> dict[int, str] | None:
    """{flag or trainer ID: app route slug} for tables that name app routes
    directly: Gen 1 and Gen 2 (keyed by event flag) and Gen 6 (keyed by
    trainer ID). None for every other group."""
    path = TRAINER_ROUTES_DIR / f"{version_group}.json"
    if not path.exists():
        return None
    data = json.loads(path.read_text(encoding="utf-8"))
    if "slugs" not in data:
        return None
    return {int(t): str(slug) for t, slug in data["slugs"].items()}


@lru_cache(maxsize=None)
def table_is_partial(version_group: str) -> bool:
    """True when the table holds only some of the game's trainers (Gen 6:
    FlagsEditorEX labels about 40%), so a route's total isn't its real total."""
    path = TRAINER_ROUTES_DIR / f"{version_group}.json"
    return path.exists() and bool(json.loads(path.read_text(encoding="utf-8")).get("partial"))


# Save game name -> trainer table, for games with a table but no crosswalk.
TRAINER_ONLY_GROUP: dict[str, str] = {"Red/Blue": "red-blue", "Yellow": "yellow", "Gold/Silver": "gold-silver"}


@lru_cache(maxsize=None)
def same_trainer_groups(version_group: str) -> dict[int, int]:
    """Trainer ID -> one shared ID, for a trainer whose ID differs by version
    (Ruby/Sapphire's team grunts), so it counts once."""
    path = TRAINER_ROUTES_DIR / f"{version_group}.json"
    if not path.exists():
        return {}
    groups = json.loads(path.read_text(encoding="utf-8")).get("same_trainer", [])
    return {t: min(group) for group in groups for t in group}
