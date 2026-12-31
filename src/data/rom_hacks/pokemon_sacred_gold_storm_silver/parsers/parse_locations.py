"""Build locations_ordered.json and location_encounters.json.

The tables are the ROM's (Dynamic Dex, Sacred Gold). Drayano's PDF of wild
encounters supplies what that dump lacks: which area is which floor, the daily
swarms, and where Storm Silver differs. Where the two disagree on a table, the
ROM wins; README.md lists those places.
"""
from __future__ import annotations

from sgss_common import BOTH, META, REGION, SG, SS, dex, species_slug, write_json

METHODS = {"surf": "surf", "old_rod": "old-rod", "good_rod": "good-rod", "super_rod": "super-rod",
           "rock_smash": "rock-smash"}
TIMES = {"time_morning": "time-morning", "time_day": "time-day", "time_night": "time-night"}
SOUNDS = {"hoenn_music": "radio-hoenn", "sinnoh_music": "radio-sinnoh"}  # Meridian and Pastoral Sound

# Dex section -> location. A name that extends a WALKTHROUGH place is a floor of it.
SECTIONS = {
    "newbarktown": "new bark town", "cherrygrovecity": "cherrygrove city", "violetcity": "violet city",
    "darkcave": "dark cave violet side", "darkcavesection2": "dark cave blackthorn side",
    "ruinsofalph": "ruins of alph outside", "ruinsofalphsection2": "ruins of alph interior",
    "sprouttower": "sprout tower 2f", "sprouttowersection2": "sprout tower 3f",
    "unioncave": "union cave 1f", "unioncavesection2": "union cave b1f", "unioncavesection3": "union cave b2f",
    "slowpokewell": "slowpoke well 1f", "slowpokewellsection2": "slowpoke well b1f",
    "ilexforest": "ilex forest", "nationalpark": "national park", "ecruteakcity": "ecruteak city",
    "burnedtower": "burned tower 1f", "burnedtowersection2": "burned tower b1f",
    "belltower": "bell tower 2f", "belltowersection2": "bell tower 3f", "belltowersection3": "bell tower 4f",
    "belltowersection4": "bell tower 5f", "belltowersection5": "bell tower 6f",
    "belltowersection6": "bell tower 7f", "belltowersection7": "bell tower 8f",
    "belltowersection8": "bell tower 9f", "belltowersection9": "bell tower 10f",
    "olivinecity": "olivine city", "cianwoodcity": "cianwood city",
    "whirlislands": "whirl islands 1f", "whirlislandssection2": "whirl islands b1f",
    "whirlislandssection3": "whirl islands b2f", "whirlislandssection4": "whirl islands b3f",
    "cliffedgegate": "cliff edge gate", "cliffcave": "cliff cave",
    "mtmortar": "mt mortar 1f", "mtmortarsection2": "mt mortar 1f lower cave",
    "mtmortarsection3": "mt mortar 1f upper cave", "mtmortarsection4": "mt mortar b1f",
    "lakeofrage": "lake of rage", "icepath": "ice path 1f", "icepathsection2": "ice path b1f",
    "icepathsection3": "ice path b2f", "icepathsection4": "ice path b3f",
    "blackthorncity": "blackthorn city", "dragonsden": "dragons den", "tohjofalls": "tohjo falls",
    "victoryroad": "victory road 1f", "victoryroadsection2": "victory road 2f",
    "victoryroadsection3": "victory road 3f",
    "vermilioncity": "vermilion city", "diglettscave": "digletts cave",
    "route2section2": "route 2 north", "route2": "route 2 south",
    "mtmoonsection3": "mt moon 1f", "mtmoonsection4": "mt moon 2f", "mtmoon": "mt moon outside",
    "ceruleancity": "cerulean city", "rocktunnel": "rock tunnel 1f", "rocktunnelsection2": "rock tunnel b1f",
    "fuchsiacity": "fuchsia city", "celadoncity": "celadon city", "viridiancity": "viridian city",
    "pallettown": "pallet town", "cinnabarisland": "cinnabar island",
    "seafoamislands": "seafoam islands 1f", "seafoamislandssection2": "seafoam islands b1f",
    "seafoamislandssection3": "seafoam islands b2f", "seafoamislandssection4": "seafoam islands b3f",
    "seafoamislandssection5": "seafoam islands b4f", "viridianforest": "viridian forest",
    "ceruleancave": "cerulean cave 1f", "ceruleancavesection2": "cerulean cave 2f",
    "ceruleancavesection3": "cerulean cave b1f",
    "mtsilver": "mt silver outside", "mtsilvercavesection4": "mt silver 1f entrance",
    "mtsilvercavesection6": "mt silver 1f side room", "mtsilvercave": "mt silver 1f back room",
    "mtsilvercavesection2": "mt silver 2f", "mtsilvercavesection7": "mt silver snowy area",
    "mtsilvercavesection5": "mt silver mountainside", "mtsilvercavesection3": "mt silver 3f",
    **{f"route{n}": f"route {n}" for n in (*range(1, 49),) if n not in (2, 23)},
}
# Left out: the Safari Zone's table is filler (Lv. 10-20 Rattata in every slot),
# mtmoonsection2 repeats Mt. Moon outside, nationalparksection2 is the Bug-Catching Contest's filler,
# and ruinsofalphsection3-5 are more rooms with only Unown.
SKIPPED = {"safarizone", "mtmoonsection2", "nationalparksection2", "ruinsofalphsection3", "ruinsofalphsection4",
           "ruinsofalphsection5"}

# Places in the order they open up (the PDF's order, with towns and gyms added).
WALKTHROUGH = [
    "new bark town", "route 29", "route 46", "cherrygrove city", "route 30", "route 31", "dark cave",
    "violet city", "sprout tower", "violet gym", "route 32", "ruins of alph", "union cave", "route 33",
    "azalea town", "slowpoke well", "azalea gym", "ilex forest", "route 34", "goldenrod city", "goldenrod gym",
    "route 35", "national park", "route 36", "route 37", "ecruteak city", "burned tower", "ecruteak gym",
    "route 38", "route 39", "olivine city", "olivine lighthouse", "route 40", "route 41", "cianwood city",
    "cianwood gym", "cliff edge gate", "route 47", "cliff cave", "route 48", "safari zone gate", "safari zone", "olivine gym",
    "route 42", "mt mortar", "mahogany town", "route 43", "lake of rage", "team rocket hq", "mahogany gym",
    "goldenrod radio tower", "goldenrod tunnel", "whirl islands", "route 44", "ice path", "blackthorn city",
    "blackthorn gym", "dragons den", "route 45", "bell tower", "route 27", "tohjo falls", "route 26",
    "victory road", "indigo plateau", "vermilion city", "digletts cave", "route 6", "route 2", "pewter city",
    "pewter gym", "route 3", "route 4", "mt moon", "cerulean city", "route 5", "route 24", "route 25",
    "cerulean gym", "vermilion gym", "route 9", "route 10", "rock tunnel", "lavender town", "route 8", "route 12",
    "route 13", "route 14", "route 15", "route 11", "fuchsia city", "fuchsia gym", "route 18", "route 17",
    "route 16", "route 7", "celadon city", "celadon gym", "saffron city", "saffron gym", "viridian city", "route 1",
    "pallet town", "route 21", "route 22", "cinnabar island", "route 20", "route 19", "seafoam islands",
    "cinnabar gym", "viridian gym", "viridian forest", "cerulean cave", "route 28", "mt silver", "embedded tower",
    "sinjoh ruins",
]

# Storm Silver's levels in these places, relative to Sacred Gold's (PDF: "Sacred
# Gold Wild Levels" / "Storm Silver Wild Levels").
SS_LEVELS = {"whirl islands b3f": -5, **{f"bell tower {n}f": 5 for n in range(2, 11)}}
# Sounds that differ: (location, dex table) -> Storm Silver's pair.
SS_SOUNDS = {
    ("national park", "sinnoh_music"): ("Pinsir", "Heracross"),
    ("route 8", "hoenn_music"): ("Gengar", "Ninetales"),
}
# Daily swarms: (location, method, {game: Pokémon}).
SWARMS = [
    ("dark cave violet side", "walk", {BOTH: "Larvitar"}),
    ("violet city", "fish", {BOTH: "Whiscash"}),
    ("route 34", "walk", {BOTH: "Kadabra"}),
    ("route 35", "walk", {SG: "Illumise", SS: "Volbeat"}),
    ("route 38", "walk", {BOTH: "Farfetch’d"}),
    ("route 47", "walk", {BOTH: "Altaria"}),
    ("mt mortar 1f", "walk", {SG: "Solrock", SS: "Lunatone"}),
    ("route 44", "fish", {BOTH: "Remoraid"}),
    ("route 45", "walk", {BOTH: "Rhydon"}),
    ("route 27", "surf", {BOTH: "Feebas"}),
    ("vermilion city", "surf", {BOTH: "Lanturn"}),
    ("route 3", "walk", {BOTH: "Spinda"}),
    ("route 25", "walk", {BOTH: "Lairon"}),
    ("route 9", "walk", {BOTH: "Flaaffy"}),
    ("route 12", "fish", {BOTH: "Relicanth"}),
    ("route 13", "walk", {BOTH: "Chansey"}),
    ("route 1", "walk", {BOTH: "Linoone"}),
    ("route 19", "surf", {BOTH: "Mantine"}),
    ("viridian forest", "walk", {BOTH: "Heracross"}),
]
# HeartGold's swarm slots: rates in percent, and the table whose levels they keep.
SWARM_RATES = {"walk": [("walk", 40, "time_day", 2)], "surf": [("surf", 60, "surf", 1)],
               "fish": [("old-rod", 15, "old_rod", 5), ("good-rod", 65, "good_rod", 5),
                        ("super-rod", 100, "super_rod", 5)]}


def row(name: str, levels: list[int], method: str, rates: dict, condition: str | None = None,
        game: str = BOTH) -> list:
    return [
        {"name": species_slug(name)}, {"min_level": min(levels)}, {"max_level": max(levels)},
        {"game_name": game}, {"region_name": REGION},
        [{"method": method, "rates": rates, "special": condition is not None, "special_condition": condition}],
    ]


def slots(section: dict, key: str) -> list[dict]:
    return section.get(key, {}).get("encs", [])


def tally(section: dict, key: str, rates: list[int]) -> dict[str, list]:
    """Pokémon -> [total rate, levels] of one table."""
    out: dict[str, list] = {}
    for slot, rate in zip(slots(section, key), rates):
        entry = out.setdefault(slot["s"], [0, []])
        entry[0] += rate
        entry[1].append(slot["mn"])
    return out


def walk_rows(section: dict, rates: dict) -> list[list]:
    tables = {when: tally(section, key, rates[key]) for key, when in TIMES.items()}
    names = dict.fromkeys(name for table in tables.values() for name in table)
    out = []
    for name in names:
        by_time = {when: table[name][0] for when, table in tables.items() if name in table}
        same = len(by_time) == len(TIMES) and len(set(by_time.values())) == 1
        levels = [lv for table in tables.values() if name in table for lv in table[name][1]]
        out.append(row(name, levels, "walk", {"default": next(iter(by_time.values()))} if same else by_time))
    return out


def sound_rows(location: str, section: dict, rates: dict) -> list[list]:
    """Meridian / Pastoral Sound. They take over the 10% slots, so they have those levels."""
    levels = [s["mn"] for s in slots(section, "time_day")[2:6]]
    out = []
    for key, condition in SOUNDS.items():
        ours = tally(section, key, rates[key])
        theirs = ours
        if (location, key) in SS_SOUNDS:
            theirs = {name: [20, []] for name in SS_SOUNDS[location, key]}
        for name in dict.fromkeys([*ours, *theirs]):
            if not levels:
                continue
            game = BOTH if name in ours and name in theirs else SG if name in ours else SS
            rate = (ours.get(name) or theirs[name])[0]
            out.append(row(name, levels, "walk", {"default": rate}, condition, game))
    return out


def swarm_rows(location: str, section: dict) -> list[list]:
    out = []
    for place, kind, by_game in SWARMS:
        if place != location:
            continue
        for method, rate, table, n in SWARM_RATES[kind]:
            levels = [s["mn"] for s in slots(section, table)[:n]]
            out += [row(name, levels, method, {"default": rate}, "swarm", game) for game, name in by_game.items()]
    return out


def split_levels(rows: list[list], shift: int) -> list[list]:
    """One copy per version when Storm Silver's levels are ``shift`` away from Sacred Gold's."""
    out = []
    for r in rows:
        name, low, high, _, region, methods = r
        out.append([name, low, high, {"game_name": SG}, region, methods])
        out.append([name, {"min_level": low["min_level"] + shift}, {"max_level": high["max_level"] + shift},
                    {"game_name": SS}, region, methods])
    return out


def encounters(location: str, section: dict, rates: dict) -> list[list]:
    rows = walk_rows(section, rates)
    for key, method in METHODS.items():
        rows += [row(name, levels, method, {"default": rate})
                 for name, (rate, levels) in tally(section, key, rates[key]).items()]
    rows += sound_rows(location, section, rates) + swarm_rows(location, section)
    return split_levels(rows, SS_LEVELS[location]) if location in SS_LEVELS else rows


def parent_of(location: str) -> str:
    if location in WALKTHROUGH:
        return ""
    return max((p for p in WALKTHROUGH if location.startswith(p + " ")), key=len)


def category(name: str) -> str:
    if name.endswith(" gym"):
        return "gym"
    if name.startswith("route "):
        return "route"
    return "town" if name.endswith((" town", " city")) or name == "cinnabar island" else "dungeon"


def build_routes(encs: dict) -> list[dict]:
    rates = encs["rates"]
    known = set(SECTIONS) | SKIPPED | {"rates"}
    extra = [k for k, sec in encs.items() if k not in known and any(slots(sec, t) for t in rates)]
    if extra:
        raise SystemExit(f"dex sections with encounters but no location: {extra}")
    out = []
    for key, location in SECTIONS.items():
        data = encounters(location, encs[key], rates) if key in encs else []
        if data:
            parent = parent_of(location)
            out.append({"name": location, "derives_from": parent,
                        "order": WALKTHROUGH.index(parent or location) + 1, "data": data})
    return sorted(out, key=lambda r: r["order"])


def main() -> None:
    source = META["sources"]["species_moves_and_encounters"]
    write_json("locations/locations_ordered.json", {
        "game": META["game"], "source": META["sources"]["encounters_pdf"], "total_locations": len(WALKTHROUGH),
        "locations": [{"order": i, "name": name, "category": category(name)}
                      for i, name in enumerate(WALKTHROUGH, 1)],
    })
    routes = build_routes(dex()["encs"])
    write_json("locations/location_encounters.json", {"game": META["game"], "source": source, "routes": routes})
    print(f"  {len(routes)} places with wild encounters")


if __name__ == "__main__":
    main()
