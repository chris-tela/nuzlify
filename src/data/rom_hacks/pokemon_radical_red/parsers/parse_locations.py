"""Build locations_ordered.json, location_encounters.json and special_encounters.json.

The tables are the dex's, plus the few it lacks (SHEET_PLACES), which come from the
official location sheet. The levels of gifts and overworld Pokémon aren't in it;
they come from the "Statics & Special Pokemon" and "Gifts" tabs of the official
location sheet, copied into LEVELS below.
"""
from __future__ import annotations

import re
from datetime import datetime

from rr_common import GAME, META, REGION, dex, load_workbook, slug_of, write_json

# Slot rates in percent (the "Rarity" columns of the location sheet).
RATES = {
    "walk": [20, 20, 10, 10, 10, 10, 5, 5, 4, 4, 1, 1],
    "wild-surf": [60, 30, 5, 4, 1], "wild-oldRod": [70, 30], "wild-goodRod": [60, 20, 20],
    "wild-superRod": [40, 40, 15, 4, 1], "wild-smash": [60, 30, 5, 4, 1],
}
METHODS = {"wild-surf": "surf", "wild-oldRod": "old-rod", "wild-goodRod": "good-rod",
           "wild-superRod": "super-rod", "wild-smash": "rock-smash"}

# Places with floors: each floor is its own entry, under this name.
DUNGEONS = ["viridian forest", "digletts cave", "mt moon", "rock tunnel", "pokemon tower", "rocket hideout",
            "silph co", "safari zone", "seafoam islands", "pokemon mansion", "cerulean cave", "victory road",
            "mt ember"]
# Rooms that aren't places of their own: everything in them belongs to the whole.
WHOLES = {"ss anne": "ss anne", "pokemon league": "indigo plateau", "underground path": "underground path"}
# Dex name -> the location sheet's, where that says more.
RENAMES = {
    "safari zone area 1": "safari zone center", "safari zone area 2": "safari zone east",
    "safari zone area 3": "safari zone north", "safari zone area 4": "safari zone west",
    "safari zone moltres den": "safari zone far west", "viridian forest heart": "viridian forest expansion",
    "celadon city game corner exchange": "celadon city game corner", "indigo plateau league approach": "indigo plateau",
    "three isle port": "three island port", "three isle path": "three island",
    # The dex counts from B1F; the ground floor is 1F, as in FireRed and the location sheet.
    **{f"seafoam islands b{n}f": f"seafoam islands {f'b{n - 1}f' if n > 1 else '1f'}" for n in range(1, 6)},
}
# The walkthrough visits these gyms earlier than the dex lists them (Trainer Order tab of the boss sheets).
GYM_AFTER = {"Cerulean City Gym": "Route 25 Bill's House", "Vermilion City Gym": "S.S. Anne Captain's Quarters"}

STARTER_LEVEL = 5
# (location, slug) -> level.
LEVELS = {
    ("route 4", "magikarp"): 5, ("route 5", "eevee"): 5, ("celadon city", "eevee"): 25,
    ("saffron city", "tauros-paldea-blaze-breed"): 35, ("saffron city", "tauros-paldea-aqua-breed"): 35,
    ("silph co 7f", "lapras"): 25, ("cerulean gym", "finizen"): 5, ("celadon gym", "ogerpon"): 5,
    ("cerulean cave 2f", "kubfu"): 30, ("viridian gym", "dragapult"): 100, ("cerulean gym", "drednaw"): 100,
    ("saffron city", "cosmog"): 50, ("treasure beach", "pikachu-libre"): 100, ("kindle road", "pinsir"): 100,
    ("mt ember summit", "aerodactyl"): 100, ("two island", "clefable"): 100, ("berry forest", "mew"): 100,
    ("route 12", "snorlax"): 45, ("route 16", "snorlax"): 45,
    ("seafoam islands b4f", "articuno"): 70, ("seafoam islands b4f", "articuno-galar"): 70,
    ("power plant", "zapdos"): 70, ("power plant", "zapdos-galar"): 70,
    ("safari zone far west", "moltres"): 70, ("safari zone far west", "moltres-galar"): 70,
    ("cerulean cave b1f", "mewtwo"): 70, ("seafoam islands kyogres chamber", "kyogre"): 100,
    ("mt ember summit", "heatran"): 90, ("mt moon b2f", "cobalion"): 65, ("rock tunnel b1f", "terrakion"): 65,
    ("viridian forest expansion", "virizion"): 65, ("seafoam islands b1f", "keldeo"): 70,
    ("rock tunnel magearnas chamber", "magearna"): 90, ("pokemon tower 9f", "marshadow"): 100,
    ("victory road 2f", "walking-wake"): 80, ("pokemon mansion gouging fires room", "gouging-fire"): 80,
    ("silph co raging bolts office", "raging-bolt"): 80,
}
# Places the dex has some or all tables missing for: the sheet's name -> (location, parent).
SHEET_PLACES = {
    "FUCHSIA CITY": ("fuchsia city", ""), "S.S. ANNE": ("ss anne", ""), "ROUTE 11": ("route 11", ""),
    "SEAFOAM B4F": ("seafoam islands b4f", "seafoam islands"),
}
# Each tab stacks a place's tables in this order.
SHEET_TABS = {
    "Fishing & Surfing": ("wild-oldRod", "wild-goodRod", "wild-superRod", "wild-surf"),
    "Grass & Caves": ("wild-day", "wild-night"),
}
FIXED = {"fixed-gift": ("gift", "gift"), "fixed-overworld": ("static", "static"), "fixed-trade": ("trade", "trade")}


def plain(name: str) -> str:
    text = re.sub(r"[.'’]", "", name.lower())
    return re.sub(r"\s+", " ", text)


def place(area_name: str) -> tuple[str, str]:
    """(location, parent) of a dex area; the parent is "" for a place of its own."""
    name = plain(area_name)
    name = RENAMES.get(name, name)
    whole = next((w for prefix, w in WHOLES.items() if name.startswith(prefix)), None)
    if whole:
        return whole, ""
    dungeon = next((d for d in DUNGEONS if name.startswith(d)), None)
    if dungeon:
        return name, dungeon if name != dungeon else ""
    if name.endswith(" gym"):
        return re.sub(r" (city|island)(?= gym)", "", name), ""
    m = re.match(r"(route \d+)( north| south)?|.*? (?:town|city)|\w+ island(?: port)?", name)
    if m:
        return m.group(0), m.group(1) if m.group(2) else ""
    # A building of a place without "town" in its name (Cape Brink House).
    return re.sub(r" (house|port)$", "", name), ""


def ordered_areas() -> list[dict]:
    """The dex's areas in the order the walkthrough reaches them."""
    areas = [a for a in dex()["areas"] if a["name"] not in GYM_AFTER]
    for gym in (a for a in dex()["areas"] if a["name"] in GYM_AFTER):
        areas.insert(next(i for i, a in enumerate(areas) if a["name"] == GYM_AFTER[gym["name"]]) + 1, gym)
    return areas


def only(table: dict | None) -> list:
    """The entries of a table keyed by the level cap it opens at."""
    return [entry for entries in (table or {}).values() for entry in entries]


def row(slug: str, low: int, high: int, method: str, rates: dict, condition: str | None = None) -> list:
    return [
        {"name": slug}, {"min_level": low}, {"max_level": high}, {"game_name": GAME}, {"region_name": REGION},
        [{"method": method, "rates": rates, "special": condition is not None, "special_condition": condition}],
    ]


def tally(slots: list, rates: list[int]) -> dict[str, list[int]]:
    """slug -> [total rate, lowest level, highest level]."""
    if slots and len(slots) != len(rates):
        raise SystemExit(f"{len(slots)} encounter slots, expected {len(rates)}")
    out: dict[str, list[int]] = {}
    for (species, low, high), rate in zip(slots, rates):
        entry = out.setdefault(slug_of(species), [0, low, high])
        out[slug_of(species)] = [entry[0] + rate, min(entry[1], low), max(entry[2], high)]
    return out


def walk_rows(area: dict) -> list[list]:
    day, night = (tally(only(area.get(f"wild-{t}")), RATES["walk"]) for t in ("day", "night"))
    out = []
    for slug in dict.fromkeys([*day, *night]):
        rates = {f"time-{t}": table[slug][0] for t, table in (("day", day), ("night", night)) if slug in table}
        if len(rates) == 2 and len(set(rates.values())) == 1:
            rates = {"default": next(iter(rates.values()))}
        found = [table[slug] for table in (day, night) if slug in table]
        out.append(row(slug, min(f[1] for f in found), max(f[2] for f in found), "walk", rates))
    return out


def raid_rows(area: dict) -> list[list]:
    """Raid Dens. A den picks evenly among its Pokémon; their level depends on the stars, so it is left at 0."""
    out = []
    for stars in range(1, 7):
        slugs = list(dict.fromkeys(slug_of(species) for species, _ in only(area.get(f"raid{stars}"))))
        out += [row(slug, 0, 0, "raid-den", {"default": round(100 / len(slugs))}, f"raid-{stars}-star") for slug in slugs]
    return out


def encounters(area: dict) -> list[list]:
    rows = walk_rows(area)
    for key, method in METHODS.items():
        rows += [row(slug, low, high, method, {"default": rate})
                 for slug, (rate, low, high) in tally(only(area.get(key)), RATES[key]).items()]
    return rows + raid_rows(area)


def sheet_levels(value) -> tuple[int, int]:
    """"27-29", or the date Sheets makes of "2-4"."""
    if isinstance(value, datetime):
        return value.month, value.day
    low, _, high = str(value).partition("-")
    return int(low), int(high or low)


def sheet_tables(rows: list[tuple], keys: tuple[str, ...], ids: dict[str, int]) -> dict[str, dict]:
    """location -> an area like the dex's, from one tab of the location sheet.

    A place's name is above its "Pokémon" column; the names themselves are one
    column to the right and the levels two.
    """
    out: dict[str, dict] = {}
    for i, cells in enumerate(rows):
        for col, cell in enumerate(cells):
            if cell not in SHEET_PLACES:
                continue
            slots = []
            for line in rows[i + 2:]:
                if len(line) <= col + 2 or not line[col + 1]:
                    break
                slots.append([ids[str(line[col + 1]).strip().lower()], *sheet_levels(line[col + 2])])
            area = out.setdefault(cell, {})
            if len(area) == len(keys):
                raise SystemExit(f"{cell} has more tables than {keys}")
            area[keys[len(area)]] = {"0": slots}
    return out


def add_sheet_tables(routes: dict[str, dict], order: dict[str, int]) -> None:
    """Add the location sheet's tables for the methods the dex has none for."""
    ids = {s["key"].lower(): s["ID"] for s in reversed(dex()["species"].values())}
    workbook = load_workbook("locations.xlsx")
    for tab, keys in SHEET_TABS.items():
        for sheet_name, area in sheet_tables(list(workbook[tab].iter_rows(values_only=True)), keys, ids).items():
            name, parent = SHEET_PLACES[sheet_name]
            route = routes.setdefault(name, {
                "name": name, "derives_from": parent, "order": order[parent or name], "data": []})
            known = {row_[5][0]["method"] for row_ in route["data"]}
            route["data"] += [row_ for row_ in encounters(area) if row_[5][0]["method"] not in known]


def category(name: str) -> str:
    if name.endswith(" gym"):
        return "gym"
    if name.startswith("route "):
        return "route"
    return "town" if re.search(r" (town|city|island|plateau)$", name) else "dungeon"


def walkthrough() -> list[str]:
    names = []
    for area in ordered_areas():
        name, parent = place(area["name"])
        names.append(parent or name)
    return list(dict.fromkeys(names))


def build_routes() -> list[dict]:
    order = {name: i for i, name in enumerate(walkthrough(), 1)}
    out: dict[str, dict] = {}
    for area in ordered_areas():
        data = encounters(area)
        if data:
            name, parent = place(area["name"])
            if name in out:
                raise SystemExit(f"two encounter tables for {name}")
            out[name] = {"name": name, "derives_from": parent, "order": order[parent or name], "data": data}
    add_sheet_tables(out, order)
    return sorted(out.values(), key=lambda r: r["order"])


def special(slug: str, name: str, category_: str, method: str, location: str | None, level: int) -> dict:
    return {"pokemon_name": name, "slug": slug, "category": category_, "method": method, "location": location,
            "level": level, "game_names": [GAME]}


def build_specials() -> list[dict]:
    out, missing = [], []
    for area in ordered_areas():
        location, _ = place(area["name"])
        for key, (category_, method) in FIXED.items():
            for species in only(area.get(key)):
                slug, name = slug_of(species), dex()["species"][str(species)]["key"]
                level = LEVELS.get((location, slug), 0)
                if area["name"] == "Pallet Town Oak's Lab":
                    level = STARTER_LEVEL
                if category_ == "static" and not level:
                    missing.append((location, slug))
                out.append(special(slug, name, category_, method, location, level))
        for species in only(area.get("fixed-roaming")):
            out.append(special(slug_of(species), dex()["species"][str(species)]["key"], "static", "roaming", None, 80))
    if missing:
        raise SystemExit(f"no level for {missing}; add them to LEVELS")
    return out


def main() -> None:
    source = META["sources"]["dex"]
    names = walkthrough()
    write_json("locations/locations_ordered.json", {
        "game": META["game"], "source": source, "total_locations": len(names),
        "locations": [{"order": i, "name": n, "category": category(n)} for i, n in enumerate(names, 1)],
    })
    routes, specials = build_routes(), build_specials()
    write_json("locations/location_encounters.json", {"game": META["game"], "source": source, "routes": routes})
    write_json("locations/special_encounters.json", {"game": META["game"], "source": source, "encounters": specials})
    print(f"  {len(names)} places, {len(routes)} encounter tables, {len(specials)} gifts, trades and statics")


if __name__ == "__main__":
    main()
