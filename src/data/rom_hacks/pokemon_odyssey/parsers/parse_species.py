"""Build species/complete_overlay.json: every Pokémon's types, abilities and base stats.

Source: pokedex.xlsx. Each dex tab prints three Pokémon side by side (columns
A, D, G: name, Type, Ability, ...) and their stat tables in columns J-Q, headed
by the same name with an "Odyssey" and a "Vanilla" row. The "Lords of the sea"
exist only in bosses.xlsx, with their stats next to the team.

The app reads this file for the hack's Pokémon instead of the official data, so
Etrian Variants (Fire/Electric Vulpix, Aether Ralts, ...) show and calculate as
they are in the game.
"""
from __future__ import annotations

from odyssey_common import bare_name, clean, is_variant, load_workbook, slug_for, write_json

DEX_TABS = ("#1-151", "#152-251", "#252-386", "4th Gen", "Paradox")
STAT_KEYS = ("base_hp", "base_attack", "base_defense",
             "base_special_attack", "base_special_defense", "base_speed")
STAT_COLUMN = 10

# Workbook spelling -> PokeAPI ability slug.
ABILITY_ALIASES = {"compoundeyes": "compound-eyes", "lightningrod": "lightning-rod", "keen-eyes": "keen-eye"}

# The game has one Grimer line and one Voltorb line, the variant one. The form
# slug is the encounter's; the plain slug is what an evolution may lead to.
ALSO_AS = {"grimer-alola": "grimer", "muk-alola": "muk", "voltorb-hisui": "voltorb", "electrode-hisui": "electrode"}


def ability_slug(name: str) -> str:
    slug = clean(name).lower().replace("'", "").replace(" ", "-")
    return ABILITY_ALIASES.get(slug, slug)


def split_slash(text: str) -> list[str]:
    return [clean(p) for p in text.split("/") if clean(p)]


def stats_row(ws, r: int, first_col: int) -> dict[str, int]:
    return {key: int(ws.cell(r, first_col + i).value) for i, key in enumerate(STAT_KEYS)}


def parse_dex(ws) -> list[dict]:
    stats = {}
    for r in range(1, ws.max_row):
        if clean(ws.cell(r + 1, STAT_COLUMN).value) == "HP":
            stats[bare_name(clean(ws.cell(r, STAT_COLUMN).value))] = stats_row(ws, r + 2, STAT_COLUMN)
    out = []
    for r in range(1, ws.max_row):
        for c in (1, 4, 7):
            if clean(ws.cell(r + 1, c).value) != "Type:":
                continue
            name = clean(ws.cell(r, c).value)
            slug = slug_for(name)
            row = {
                "slug": slug, "name": bare_name(name).title().replace("'S", "'s").replace("'D", "'d"),
                "is_variant": is_variant(name),
                "types": [t.lower() for t in split_slash(clean(ws.cell(r + 1, c + 1).value))],
                "abilities": [ability_slug(a) for a in split_slash(clean(ws.cell(r + 2, c + 1).value))],
                **stats[bare_name(name)],
            }
            if slug.endswith("-battle-bond"):
                row["base_slug"] = slug.removesuffix("-battle-bond")
            out.append(row)
    return out


def parse_sea_lords(ws) -> list[dict]:
    """Boss-only species: "Narmer" + Level/Type rows, base stats in columns D-I."""
    out = []
    for r in range(1, ws.max_row):
        if clean(ws.cell(r, 4).value) != "BASE STATS":
            continue
        name = clean(ws.cell(r, 1).value)
        out.append({
            "slug": slug_for(name), "name": name, "is_variant": False,
            "types": [t.lower() for t in split_slash(clean(ws.cell(r + 2, 2).value))],
            "abilities": [ability_slug(clean(ws.cell(r + 6, 1).value))],
            **stats_row(ws, r + 2, 4),
        })
    return out


def parse_abyssal_god(ws) -> list[dict]:
    """The two parts of the last boss, on cards titled TENTACLE and ABYSS EYE."""
    out = []
    for r in range(1, ws.max_row):
        for c in range(1, ws.max_column + 1):
            if clean(ws.cell(r + 2, c).value) != "TYPE" or clean(ws.cell(r + 8, c).value) != "BASE STATS":
                continue
            name = clean(ws.cell(r, c).value).title()
            values = [ws.cell(r + 10 + 2 * block, c + i).value for block in (0, 1) for i in range(3)]
            out.append({
                "slug": slug_for(name), "name": name, "is_variant": False,
                "types": [t.lower() for t in split_slash(clean(ws.cell(r + 3, c).value))],
                "abilities": [ability_slug(clean(ws.cell(r + 5, c).value))],
                **{k: int(v) for k, v in zip(STAT_KEYS, values)},
            })
    return out


def build() -> list[dict]:
    dex = load_workbook("pokedex.xlsx")
    bosses = load_workbook("bosses.xlsx")
    rows = [row for tab in DEX_TABS for row in parse_dex(dex[tab])]
    rows += [{**row, "slug": ALSO_AS[row["slug"]]} for row in rows if row["slug"] in ALSO_AS]
    rows += parse_sea_lords(bosses["Lords of the sea"])
    rows += parse_abyssal_god(bosses["Abyssal God - Bossfight guide"])
    return rows


def main() -> None:
    rows = build()
    write_json("species/complete_overlay.json", {"pokemon": rows})
    print(f"  {len(rows)} species, {sum(r['is_variant'] for r in rows)} Etrian Variants")


if __name__ == "__main__":
    main()
