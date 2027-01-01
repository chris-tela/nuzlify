"""A rom hack's own type chart, for hacks that change it.

A hack with a custom type (Odyssey's Aether) ships a public battle.json next to
its meta.json: type chart, new and reworked moves, new abilities. The frontend
reads the same file for the damage calculator (src/frontend/src/utils/romhackBattle.ts).
"""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

try:
    from . import romhack_meta
except ImportError:  # imported as a top-level module (populate scripts, tests)
    import romhack_meta


@lru_cache(maxsize=16)
def battle_rules(game_name: str, hacks_dir: Path = romhack_meta.HACKS_DIR) -> dict | None:
    """The hack's battle.json, or None for every game that has none."""
    folder = romhack_meta.folder_for(game_name, hacks_dir)
    path = hacks_dir / folder / "battle.json" if folder else None
    if path is None or not path.is_file():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def types_for(game_name: str | None, types_data: list, hacks_dir: Path = romhack_meta.HACKS_DIR) -> list:
    """The type rows to score a team with: the hack's chart, else ``types_data`` unchanged."""
    rules = battle_rules((game_name or "").lower(), hacks_dir)
    if not rules or not rules.get("type_chart"):
        return types_data
    chart: dict[str, dict[str, float]] = rules["type_chart"]

    def names(matches) -> list[dict]:
        return [{"name": name} for name in chart if matches(name)]

    return [
        {
            "type_name": t,
            "generation_introduction": 1,
            "past_damage_relations": [],
            "current_damage_relations": {
                "double_damage_to": names(lambda d: chart[t].get(d) == 2),
                "half_damage_to": names(lambda d: chart[t].get(d) == 0.5),
                "no_damage_to": names(lambda d: chart[t].get(d) == 0),
                "double_damage_from": names(lambda a: chart[a].get(t) == 2),
                "half_damage_from": names(lambda a: chart[a].get(t) == 0.5),
                "no_damage_from": names(lambda a: chart[a].get(t) == 0),
            },
        }
        for t in chart
    ]
