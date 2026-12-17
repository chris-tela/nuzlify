"""Build the Complete-mode species overlay from wiki type changes + scraped stats."""
from __future__ import annotations

import json
import os
import re

from redux_common import SPECIES_DIR, WIKI_DIR, dump_json, read_wiki, species_to_slug

STAT_KEYS = (
    "base_hp", "base_attack", "base_defense",
    "base_special_attack", "base_special_defense", "base_speed",
)
STAT_FROM_JSON = {
    "HP": "base_hp",
    "ATK": "base_attack",
    "DEF": "base_defense",
    "SPA": "base_special_attack",
    "SPD": "base_special_defense",
    "SPE": "base_speed",
}

# Dex numbers with Complete-only type changes (genMonChanges.md). Canon Fairy omitted.
COMPLETE_TYPE_DEX = {
    5, 6, 21, 22, 38, 55, 78, 83, 90, 154, 164, 181, 200, 209, 210, 216, 217,
    254, 284, 313, 314, 328, 329, 330, 333, 334, 354, 362, 370, 405, 428, 429,
    466, 476, 480, 481, 482, 496, 497, 499, 500, 502, 503, 517, 518, 531, 574,
    575, 576, 584, 614,
}

TYPE_ROW = re.compile(
    r"\|[^\n]*?#(\d+)\s+\[[^\]]+\][^\n]*\|[^\n]*\|[^\n]*\|",
    re.I,
)
TYPE_IMG = re.compile(r"!\[\]\[([a-z]+)\]", re.I)


def parse_type_changes(markdown: str) -> dict[int, list[str]]:
    """Dex -> Complete types from the Type Changes table."""
    out: dict[int, list[str]] = {}
    in_table = False
    for line in markdown.splitlines():
        if "Old Type" in line and "New Type" in line:
            in_table = True
            continue
        if in_table and line.startswith("## "):
            break
        if not in_table or not line.startswith("|"):
            continue
        dex_m = re.search(r"#(\d+)", line)
        if not dex_m:
            continue
        dex = int(dex_m.group(1))
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) < 3:
            continue
        new_cell = cells[2]
        types = [t.lower() for t in TYPE_IMG.findall(new_cell)]
        types = [t for t in types if t in {
            "normal", "fire", "water", "electric", "grass", "ice", "fighting",
            "poison", "ground", "flying", "psychic", "bug", "rock", "ghost",
            "dragon", "dark", "steel", "fairy",
        }]
        if types:
            out[dex] = types
    return out


def load_scraped_mon(dex: int) -> dict | None:
    path = os.path.join(WIKI_DIR, "scrapedJSON", "pokemon", f"{dex:03d}.json")
    if not os.path.isfile(path):
        return None
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, list) and data:
        return data[0]
    if isinstance(data, dict):
        return data
    return None


def ability_slugs(names: list[str]) -> list[str]:
    out = []
    for name in names[:2]:
        slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
        if slug:
            out.append(slug)
    return out


def overlay_delta(dex: int, type_map: dict[int, list[str]]) -> dict | None:
    row = load_scraped_mon(dex)
    if not row:
        slug = None
        delta = {"dex": dex, "slug": slug, "poke_id": dex}
        if dex in type_map:
            delta["types"] = type_map[dex]
            return delta
        return None
    slug = species_to_slug(row.get("Name") or "")
    delta: dict = {"dex": dex, "slug": slug, "poke_id": dex}
    changed = False
    if dex in type_map:
        delta["types"] = type_map[dex]
        changed = True
    abilities = ability_slugs(row.get("Ability") or [])
    if abilities:
        delta["abilities"] = abilities
        changed = True
    stats = row.get("STATS") or {}
    vanilla = row.get("VANILLA STATS") or {}
    for src, dest in STAT_FROM_JSON.items():
        com = stats.get(src)
        cla = vanilla.get(src)
        if com is None:
            continue
        try:
            com_i = int(com)
        except (TypeError, ValueError):
            continue
        cla_i = None
        try:
            cla_i = int(cla) if cla is not None else None
        except (TypeError, ValueError):
            cla_i = None
        if cla_i is None or com_i != cla_i:
            delta[dest] = com_i
            changed = True
    return delta if changed else None


def main() -> None:
    types = parse_type_changes(read_wiki("genMonChanges.md"))
    pokemon = []
    for dex in range(1, 650):
        row = overlay_delta(dex, types)
        if row and row.get("slug"):
            pokemon.append(row)
    dump_json(os.path.join(SPECIES_DIR, "complete_overlay.json"), {
        "game": "blaze-black-2-redux / volt-white-2-redux",
        "variant": "complete",
        "notes": "Complete-only deltas vs Gen 8 / wiki VANILLA STATS. Canon Fairy omitted.",
        "pokemon": pokemon,
    })
    print(f"wrote {len(pokemon)} overlay rows (type changes in table: {len(types)})")


if __name__ == "__main__":
    main()
