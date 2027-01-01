"""Build species/complete_overlay.json: every Pokémon's types, abilities, base stats and evolutions.

The app reads this file for Radical Red runs only, in place of the official data,
so a buffed Pokémon shows and calculates as it is in this game and nowhere else.
Every species in the dex is written, changed or not: the file is then a complete
statement of the hack's Pokédex, and a later correction to the official data
can't leak into it.
"""
from __future__ import annotations

from rr_common import (MEGA_METHOD, STATS, base_slug, dex, slugify, species_abilities, species_slug, species_types,
                       write_json)

# Evolution methods whose first parameter is a level (dex ``evolutions`` texts).
LEVEL_METHODS = {4, 8, 9, 10, 11, 12, 13, 16, 18, 20, 21, 22, 23, 28, 30, 31}
ITEM_METHOD = 7
# Nincada's empty shell. Hardcore Mode has no Shedinja, and Normal needs a free slot and a ball.
SHED_METHOD = 14


def evolution(record: list[int]) -> dict | None:
    """One evolution in the shape all_pokemon.evolution_data has."""
    method, what, target, _ = record
    if method in (MEGA_METHOD, SHED_METHOD) or str(target) not in dex()["species"]:
        return None
    trigger = "use-item" if method == ITEM_METHOD else "level-up"
    return {"evolves_to": {
        "species": species_slug(dex()["species"][str(target)]),
        "evolution_details": [{"min_level": what if method in LEVEL_METHODS else None, "trigger": {"name": trigger}}],
    }}


def evolutions(record: dict) -> list[dict]:
    """Every evolution, with the ways of reaching the same one merged."""
    out: dict[str, dict] = {}
    for evo in filter(None, map(evolution, record.get("evolutions") or [])):
        to = evo["evolves_to"]
        if to["species"] in out:
            out[to["species"]]["evolves_to"]["evolution_details"] += to["evolution_details"]
        else:
            out[to["species"]] = evo
    return list(out.values())


def overlay_row(record: dict) -> dict:
    row = {
        "slug": species_slug(record), "name": record["name"],
        "types": species_types(record),
        "abilities": [slugify(a) for a in species_abilities(record)],
        **{f"base_{stat}": value for stat, value in zip(STATS, record["stats"])},
        "evolution_data": evolutions(record),
    }
    base = base_slug(record)
    if base:
        row["base_slug"] = base
    return row


def build() -> list[dict]:
    rows: dict[str, dict] = {}
    for record in dex()["species"].values():
        row = overlay_row(record)
        # Cosmetic forms (Unown, Deerling, ...) repeat their first form's data.
        rows.setdefault(row["slug"], row)
    return list(rows.values())


def main() -> None:
    rows = build()
    write_json("species/complete_overlay.json", {"pokemon": rows})
    print(f"  {len(rows)} species and forms")


if __name__ == "__main__":
    main()
