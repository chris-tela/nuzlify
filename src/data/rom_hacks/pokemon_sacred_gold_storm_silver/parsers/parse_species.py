"""Build species/complete_overlay.json: types, abilities and base stats of the Complete version.

The Classic version keeps the official ones, so it needs no file.
"""
from __future__ import annotations

from sgss_common import ability_name, dex, slugify, species_slug, write_json

STATS = {"hp": "base_hp", "at": "base_attack", "df": "base_defense",
         "sa": "base_special_attack", "sd": "base_special_defense", "sp": "base_speed"}
NOT_SPECIES = {"Egg", "Bad Egg"}


def overlay_row(p: dict) -> dict:
    abilities = [ability_name(a) for a in p["abs"]]
    return {
        "slug": species_slug(p["name"]),
        "types": list(dict.fromkeys(t.lower() for t in p["types"])),
        "abilities": list(dict.fromkeys(slugify(a) for a in abilities if a)),
        **{ours: p["bs"][theirs] for theirs, ours in STATS.items()},
    }


def build(poks: dict) -> list[dict]:
    return [overlay_row(p) for p in poks.values() if p["name"] not in NOT_SPECIES]


def main() -> None:
    write_json("species/complete_overlay.json", {"pokemon": build(dex()["poks"])})


if __name__ == "__main__":
    main()
