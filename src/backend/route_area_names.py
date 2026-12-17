"""
Names for PokeAPI location areas it never named ("reversal-mountain-unknown-area-48").

PokeAPI splits some caves into many unnamed areas, often a dozen rooms with the
same encounter table, which made the Routes page list "Unknown Area 48" through
"Unknown Area 60". Each one is folded into the area Bulbapedia's walkthrough
gives it an encounter table for (scripts/_bulbapedia_cache):

- Reversal Mountain (B2W2 Part 11): "Outside" and "Inside" tables.
- Victory Road (BW Part 11): "Outside", "1F", and "2F, 3F, 4F, 5F, 6F, 7F,
  Trial Chamber" divisions. Outside and the Terrakion room were already named.
- Castelia Sewers (B2W2 Part 4): the unnamed area repeats the main table.
- Glittering Cave (XY Part 5), Reflection Cave (XY Part 6), Frost Cavern (XY
  Part 10), Victory Road (XY Part 14): one "Available Pokémon" table each, so
  the unnamed areas become the location itself (Victory Road keeps "outside").

Several areas can map to one name; their encounters are merged.
"""

from typing import Any, Optional

AREA_RENAMES: dict[str, str] = {
    "reversal-mountain-unknown-area-48": "reversal-mountain-outside",
    **{f"reversal-mountain-unknown-area-{n}": "reversal-mountain-inside" for n in range(49, 61)},
    "unova-victory-road-unknown-area-53": "unova-victory-road-1f",
    "unova-victory-road-1f-unknown-room": "unova-victory-road-1f",
    **{f"unova-victory-road-unknown-area-{n}": "unova-victory-road-2f-to-7f" for n in (54, 55, 57, 59, 60, 61, 62, 63, 64, 65, 66)},
    "castelia-sewers-unknown-area-38": "castelia-sewers",
    "glittering-cave-unknown-area-303": "glittering-cave",
    "glittering-cave-unknown-area-304": "glittering-cave",
    **{f"reflection-cave-unknown-area-{n}": "reflection-cave" for n in range(305, 309)},
    **{f"frost-cavern-unknown-area-{n}": "frost-cavern" for n in range(313, 318)},
    **{f"kalos-victory-road-unknown-area-{n}": "kalos-victory-road" for n in (322, 324, 326, 328)},
}

# The location each renamed area belongs to. A name equal to its location is the
# location's own row, so it derives from nothing.
_PARENTS = {
    "reversal-mountain-outside": "reversal-mountain",
    "reversal-mountain-inside": "reversal-mountain",
    "unova-victory-road-1f": "unova-victory-road",
    "unova-victory-road-2f-to-7f": "unova-victory-road",
}


def renamed_area(name: str) -> str:
    """The stored name for a PokeAPI area: its clean name when it had none."""
    return AREA_RENAMES.get(name, name)


def renamed_parent(new_name: str) -> Optional[str]:
    """derives_from for a renamed area: its location, or None for the location row."""
    return _PARENTS.get(new_name)


def _part(entry: list, key: str) -> Any:
    return next((p[key] for p in entry if isinstance(p, dict) and key in p), None)


def merge_encounters(*tables: Optional[list]) -> list:
    """One encounter table from several areas' tables.

    Each species keeps its lowest min level, highest max level, and every
    method; a method seen in more than one area keeps its first rates.
    """
    merged: dict[str, list] = {}
    for table in tables:
        for entry in table or []:
            name = _part(entry, "name")
            if name is None:
                continue
            methods = next((p for p in entry if isinstance(p, list)), [])
            if name not in merged:
                merged[name] = [dict(p) if isinstance(p, dict) else [dict(m) for m in p] for p in entry]
                continue
            have = merged[name]
            for part in have:
                if isinstance(part, dict) and "min_level" in part:
                    part["min_level"] = min(part["min_level"], _part(entry, "min_level"))
                if isinstance(part, dict) and "max_level" in part:
                    part["max_level"] = max(part["max_level"], _part(entry, "max_level"))
            have_methods = next((p for p in have if isinstance(p, list)), None)
            if have_methods is not None:
                seen = {m.get("method") for m in have_methods}
                have_methods.extend(dict(m) for m in methods if m.get("method") not in seen)
    out = list(merged.values())
    out.sort(key=lambda e: (_part(e, "min_level") or 0, _part(e, "name") or ""))
    return out
