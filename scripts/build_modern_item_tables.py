"""Generate src/backend/pokesave/data/items_modern.py (Gen 5-7 item IDs).

Gen 5 onward share one item numbering, so a save's held-item ID means the
same item in B/W, X/Y, ORAS, S/M and US/UM. Each generation's table holds the
IDs PokeAPI lists for that generation, named from PKHeX's English item list
(line N is item N). The two sources are cross-checked: an ID is kept only when
both have a real item there, and a name mismatch fails the build unless it is
a known rename (PKHeX uses the current English names).

Usage (download the sources first, into a directory of their own):
  curl -o <dir>/text_Items_en.txt https://raw.githubusercontent.com/kwsch/PKHeX/<sha>/PKHeX.Core/Resources/text/items/text_Items_en.txt
  curl -o <dir>/item_game_indices.csv https://raw.githubusercontent.com/PokeAPI/pokeapi/<sha>/data/v2/csv/item_game_indices.csv
  curl -o <dir>/item_names.csv https://raw.githubusercontent.com/PokeAPI/pokeapi/<sha>/data/v2/csv/item_names.csv
  python scripts/build_modern_item_tables.py <dir> <pkhex_sha> <pokeapi_sha>
"""
import csv
import re
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "src" / "backend" / "pokesave" / "data" / "items_modern.py"

# PokeAPI keeps the name from when the item came out; PKHeX uses today's.
KNOWN_RENAMES = {
    ("TM29", "Lift Key"),  # Gen 5 only: PokeAPI lists a Gen 4 key item at TM29's ID
    ("Guidebook", "Journal"), ("Sticker Case", "Seal Case"), ("Sticker Bag", "Seal Bag"),
    ("Bike", "Bicycle"), ("Lunar Feather", "Lunar Wing"), ("Secret Medicine", "Secret Potion"),
    ("Silver Feather", "Silver Wing"), ("Rainbow Feather", "Rainbow Wing"),
    ("Ilima's Normalium Z", "Ilima Normalium Z"),
}
PLACEHOLDERS = {"", "???", "(None)", "None"}


def ascii_name(name: str) -> str:
    """Match the older tables: King's Rock, Poke Ball."""
    return (name.replace("’", "'").replace("é", "e")
            .replace("♀", "-F").replace("♂", "-M").strip())


def norm(name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", ascii_name(name).lower())


def main(src: Path, pkhex_sha: str, pokeapi_sha: str) -> None:
    pkhex = (src / "text_Items_en.txt").read_text(encoding="utf-8-sig").splitlines()
    english = {r["item_id"]: r["name"] for r in csv.DictReader(open(src / "item_names.csv", encoding="utf-8"))
               if r["local_language_id"] == "9"}
    by_gen: dict[int, dict[int, str]] = {5: {}, 6: {}, 7: {}}
    for r in csv.DictReader(open(src / "item_game_indices.csv", encoding="utf-8")):
        gen = int(r["generation_id"])
        if gen in by_gen:
            by_gen[gen][int(r["game_index"])] = english.get(r["item_id"], "")

    tables: dict[int, dict[int, str]] = {}
    for gen, ids in by_gen.items():
        table = {}
        for item_id, api_name in sorted(ids.items()):
            pk_name = pkhex[item_id].strip() if item_id < len(pkhex) else ""
            if pk_name in PLACEHOLDERS or api_name.strip() in PLACEHOLDERS:
                continue
            if norm(pk_name) != norm(api_name) and (ascii_name(pk_name), api_name) not in KNOWN_RENAMES:
                raise SystemExit(f"gen {gen} item {item_id}: PKHeX {pk_name!r} vs PokeAPI {api_name!r}")
            table[item_id] = ascii_name(pk_name)
        tables[gen] = table

    lines = [
        '"""Gen 5-7 held/bag item IDs as stored in save files. GENERATED - do not edit.',
        "",
        "Built by scripts/build_modern_item_tables.py from:",
        f"  - PKHeX text_Items_en.txt @ {pkhex_sha} (names; line N is item N)",
        f"  - PokeAPI item_game_indices.csv @ {pokeapi_sha} (which IDs exist per generation)",
        "Gen 5 onward share one numbering, so each table is the previous one plus that",
        "generation's new items.",
        '"""',
        "",
    ]
    for gen in (5, 6, 7):
        lines.append(f"GEN{gen}_ITEMS: dict[int, str] = {{")
        lines.append('    0: "(None)",')
        lines += [f"    {i}: {name!r}," for i, name in tables[gen].items()]
        lines += ["}", ""]
    OUT.write_text("\n".join(lines), encoding="utf-8", newline="\n")
    print({f"gen{g}": len(t) for g, t in tables.items()}, "->", OUT)


if __name__ == "__main__":
    main(Path(sys.argv[1]), sys.argv[2], sys.argv[3])
