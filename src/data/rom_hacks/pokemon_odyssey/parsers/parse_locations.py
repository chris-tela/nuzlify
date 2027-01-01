"""Build the walkthrough order, wild encounters and special encounters.

Source: encounters_items.xlsx (the developer's "Encounters & Items" sheet). Its
"Pokémon" tab lists each area under an upper-case title; an area has blocks in
columns A, E and I, each a method header (TALL GRASS, FISHING, F.O.E., ...)
followed by rows of Pokémon, level and rate.

No written walkthrough of the hack exists, so ORDER below is the sheet's own
area order adjusted by wild levels, the level caps and the boss list.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from odyssey_common import (
    GAME, META, REGION, bare_name, clean, is_variant, load_workbook, parse_levels, slug_for, write_json,
)

# (name, category, story part). Names match the sheet's titles through area_key().
ORDER: list[tuple[str, str, int]] = [
    ("fibernia", "town", 1), ("fibernia woods", "route", 1), ("fibernia promontory", "route", 1),
    ("talrega", "town", 1), ("coastal road", "route", 1), ("seaside grotto", "dungeon", 1),
    ("talrega farm", "route", 1), ("abandoned lab", "dungeon", 1), ("sea of galazeah", "route", 1),
    ("varley woods", "route", 1), ("first stratum", "dungeon", 1), ("waterfall wood", "route", 1),
    ("yggdrasil (outside)", "route", 1), ("northern atoll", "route", 1), ("jagged mountain", "route", 1),
    ("arundel woods", "route", 1), ("maple island", "route", 1), ("aqua resort", "town", 1),
    ("second stratum (left side)", "dungeon", 1), ("cave of athari", "dungeon", 1),
    ("gorge of zanado", "route", 1), ("second stratum (right side)", "dungeon", 1),
    ("second stratum (sandy caves)", "dungeon", 1), ("thieves lair", "dungeon", 1),
    ("desert of golgonda", "dungeon", 1),
    ("charon", "town", 2), ("brigit farm", "route", 2),
    ("third stratum (1)", "dungeon", 2), ("third stratum (2)", "dungeon", 2),
    ("third stratum (3-4)", "dungeon", 2), ("third stratum (5-6)", "dungeon", 2),
    ("third stratum (deepest part)", "dungeon", 2),
    ("etria", "town", 2), ("etria graveyard", "route", 2), ("auburn thicket", "route", 2),
    ("fourth stratum (1-2)", "dungeon", 2), ("fourth stratum (3)", "dungeon", 2),
    ("fourth stratum (4)", "dungeon", 2), ("azure cave", "dungeon", 2),
    ("fourth stratum (5)", "dungeon", 2), ("lost woods", "dungeon", 2),
    ("pirate island", "route", 2),
    ("underground city", "town", 3), ("faraway island", "route", 3), ("cave of ages", "dungeon", 3),
    ("fifth stratum b1f", "dungeon", 3), ("fifth stratum b2f", "dungeon", 3),
    ("fifth stratum b3f", "dungeon", 3), ("fifth stratum b4f", "dungeon", 3),
    ("deep shrine", "dungeon", 3),
    ("acuity lakefront", "route", 3), ("lake of rage", "route", 3), ("mount chimney", "route", 3),
    ("sixth stratum (south)", "dungeon", 3), ("sixth stratum (center)", "dungeon", 3),
    ("sixth stratum (north)", "dungeon", 3), ("sixth stratum (west)", "dungeon", 3),
    ("abyssal fortress", "dungeon", 3),
    ("seventh stratum b1f", "dungeon", 4), ("seventh stratum b2f", "dungeon", 4),
    ("seventh stratum b3f", "dungeon", 4), ("porcelain cave", "dungeon", 4),
    ("seventh stratum b4f", "dungeon", 4),
    ("eighth stratum b1f", "dungeon", 4), ("eighth stratum b2f", "dungeon", 4),
    ("eighth stratum b3f", "dungeon", 4), ("eighth stratum b4f", "dungeon", 4),
    ("eighth stratum b5f", "dungeon", 4),
    ("abyssal palace", "dungeon", 4), ("claret hollows", "dungeon", 5),
]
ORDER_NAMES = [name for name, _, _ in ORDER]

# Sheet title -> location name, where dropping punctuation isn't enough.
AREA_ALIASES = {
    "first stratum - emerald grove": "first stratum",
    "second stratum - golgonda (left side)": "second stratum (left side)",
    "second stratum - golgonda (right side)": "second stratum (right side)",
    # The postgame tab names only the stratum; the F.O.E. stands at its end.
    "third stratum": "third stratum (deepest part)",
    "fourth stratum": "fourth stratum (5)",
}

METHODS = {
    "TALL GRASS": "walk", "GRASS": "walk", "CAVE": "walk", "FLOOR": "walk", "SAND": "sand",
    "HEADBUTT": "headbutt", "ROCK SMASH": "rock-smash",
    "OLD ROD": "old-rod", "GOOD ROD": "good-rod", "SUPER ROD": "super-rod",
    "EVENT": "event", "SPECIAL": "event", "F.O.E.": "foe",
}
GROUP_HEADERS = {"FISHING"}  # followed by its own OLD/GOOD/SUPER ROD headers
BLOCK_COLUMNS = (1, 5, 9)

def area_key(title: str) -> str:
    text = clean(title).lower()
    if text in AREA_ALIASES:
        return AREA_ALIASES[text]
    return re.sub(r" - (b\df)$", r" \1", text)


@dataclass
class Row:
    """One printed line: a Pokémon found one way at one level range."""
    name: str
    method: str  # a METHODS value
    levels: tuple[int, int] | None
    rate: object  # fraction, or text such as "Event" or "Trade - Sidequest"
    moves: list[str] = field(default_factory=list)


def is_title(ws, r: int) -> bool:
    """An area title: upper case in column A, with a method header two rows below."""
    text = clean(ws.cell(r, 1).value)
    if not text or text != text.upper() or text in METHODS or text in GROUP_HEADERS or text == "POKÉMON":
        return False
    return any(clean(ws.cell(r + 2, c).value) in METHODS or clean(ws.cell(r + 2, c).value) in GROUP_HEADERS
               for c in BLOCK_COLUMNS)


def split_starters(name: str) -> list[str]:
    """"Bulbasaur/ Charmander/ Squirtle" (pick one) -> three names."""
    return [clean(n) for n in name.split("/") if clean(n)]


def parse_block(ws, first: int, last: int, col: int) -> list[Row]:
    rows: list[Row] = []
    method = None
    for r in range(first, last + 1):
        text = clean(ws.cell(r, col).value)
        if not text or text in GROUP_HEADERS or text == "POKÉMON":
            continue
        if text in METHODS:
            method = METHODS[text]
            continue
        level, rate = ws.cell(r, col + 1).value, ws.cell(r, col + 2).value
        if method is None:
            continue
        if level is None and rate is None:
            if method == "foe" and rows:  # the four lines under an F.O.E. are its moves
                rows[-1].moves.append(text)
            continue
        rows.extend(Row(n, method, parse_levels(level), rate) for n in split_starters(text))
    return rows


def parse_areas(ws) -> dict[str, list[Row]]:
    titles = [r for r in range(1, ws.max_row + 1) if is_title(ws, r)]
    areas: dict[str, list[Row]] = {}
    for start, end in zip(titles, titles[1:] + [ws.max_row + 1]):
        rows = [row for col in BLOCK_COLUMNS for row in parse_block(ws, start + 1, end - 1, col)]
        # Sand is the area's walking table unless there's grass next to it.
        if any(row.method == "sand" for row in rows) and not any(row.method == "walk" for row in rows):
            for row in rows:
                row.method = "walk" if row.method == "sand" else row.method
        areas[area_key(ws.cell(start, 1).value)] = rows
    return areas


def wild_slug(name: str) -> str:
    # Battle Bond is a power-up of the normal species, which is what gets caught.
    return slug_for(name).removesuffix("-battle-bond")


def wild_rows(rows: list[Row]) -> list[list]:
    """Wild encounters in route.data shape, one entry per species with its methods merged."""
    out: dict[str, dict] = {}
    for row in rows:
        if row.method in ("event", "foe") or not isinstance(row.rate, (int, float)):
            continue
        entry = out.setdefault(wild_slug(row.name), {"levels": [], "methods": {}})
        entry["levels"].append(row.levels)
        entry["methods"][row.method] = entry["methods"].get(row.method, 0) + row.rate * 100
    return [route_entry(slug, e["levels"], [(m, round(rate, 1)) for m, rate in e["methods"].items()])
            for slug, e in out.items()]


def route_entry(slug: str, levels: list, methods: list[tuple[str, float | None]]) -> list:
    known = [lv for lv in levels if lv]
    return [
        {"name": slug},
        {"min_level": min((lo for lo, _ in known), default=None)},
        {"max_level": max((hi for _, hi in known), default=None)},
        {"game_name": GAME},
        {"region_name": REGION},
        [{"method": m, "rates": {"default": int(r) if r is not None and r == int(r) else r},
          "special": False, "special_condition": None} for m, r in methods],
    ]


def special_entry(name: str, location: str, level: int, category: str, method: str, note: str | None) -> dict:
    return {
        "pokemon_name": bare_name(name), "slug": wild_slug(name), "category": category, "method": method,
        "location": location, "location_raw": location, "level": level, "note": note,
        "is_variant": is_variant(name),
    }


def specials_from(location: str, rows: list[Row], postgame: bool = False) -> list[dict]:
    out = []
    for row in rows:
        level = row.levels[1] if row.levels else 0
        label = clean(row.rate).lower()
        if row.method == "foe":
            note = "F.O.E." + (f": {', '.join(row.moves)}" if row.moves else "")
            out.append(special_entry(row.name, location, level, "F.O.E.", "static", note))
        elif row.method == "event":
            if "trade" in label:
                kind = ("Trade", "npc-trade")
            elif "sidequest" in label:
                kind = ("Gift", "gift")
            else:
                kind = ("Static", "static")
            note = "Postgame" if postgame else clean(row.rate)
            if "B.B" in row.name:
                note += ", Battle Bond"
            out.append(special_entry(row.name, location, level, *kind, note))
    return out


def parse_postgame(ws) -> list[dict]:
    """The postgame tab: small blocks (title, "EVENT (Postgame)", header, one Pokémon)."""
    out = []
    for r in range(1, ws.max_row + 1):
        for c in range(1, ws.max_column + 1):
            if not clean(ws.cell(r, c).value).startswith("EVENT"):
                continue
            row = Row(clean(ws.cell(r + 2, c).value), "event", parse_levels(ws.cell(r + 2, c + 1).value), "Event")
            out += specials_from(area_key(ws.cell(r - 1, c).value), [row], postgame=True)
    return out


def parse_naval(ws) -> tuple[list[list], list[dict]]:
    """Sea encounters. The sheet gives four lists of three per story stage, without rates."""
    levels: dict[str, list] = {}
    foes = []
    for r in range(1, ws.max_row + 1):
        for c in range(1, ws.max_column + 1):
            text = clean(ws.cell(r, c).value)
            if re.fullmatch(r"ENCOUNTER #\d", text):
                for i in range(2, 5):
                    name = clean(ws.cell(r + i, c).value)
                    if name:
                        levels.setdefault(wild_slug(name), []).append(parse_levels(ws.cell(r + i, c + 1).value))
            elif text == "F.O.E.":
                moves = [clean(ws.cell(r + i, c).value) for i in range(3, 7)]
                foes.append(Row(clean(ws.cell(r + 2, c).value), "foe", parse_levels(ws.cell(r + 2, c + 1).value),
                                "Event", [m for m in moves if m]))
    wild = [route_entry(slug, lv, [("naval-exploration", None)]) for slug, lv in levels.items()]
    return wild, specials_from("sea of galazeah", foes)


def parse_wonder_trade(ws) -> list[dict]:
    out = []
    for c in range(1, ws.max_column + 1):
        if clean(ws.cell(4, c).value) != "POKÉMON":
            continue
        for r in range(5, ws.max_row + 1):
            name = clean(ws.cell(r, c).value)
            levels = parse_levels(ws.cell(r, c + 1).value)
            if name and levels:
                out.append(special_entry(name, "talrega", levels[1], "Wonder Trade", "npc-trade", "Wonder Trade"))
    return out


def main() -> None:
    wb = load_workbook("encounters_items.xlsx")
    areas = parse_areas(wb["Pokémon"])
    unknown = sorted(set(areas) - set(ORDER_NAMES))
    if unknown:
        raise SystemExit(f"areas missing from ORDER: {unknown}")

    wild = {name: wild_rows(rows) for name, rows in areas.items()}
    specials = [s for name, rows in areas.items() for s in specials_from(name, rows)]
    wild["sea of galazeah"], sea_foes = parse_naval(wb["Naval Explorations"])
    specials += sea_foes + parse_postgame(wb["Pokémon (Postgame)"]) + parse_wonder_trade(wb["Wonder Trade"])
    specials.sort(key=lambda s: ORDER_NAMES.index(s["location"]))

    source = META["sources"]["encounters_and_items"]
    write_json("locations/locations_ordered.json", {
        "game": META["game"], "version": META["version"], "source": source, "total_locations": len(ORDER),
        "locations": [{"order": i, "name": n, "category": c, "part": p} for i, (n, c, p) in enumerate(ORDER, 1)],
    })
    write_json("locations/location_encounters.json", {
        "game": META["game"], "source": source,
        "routes": [{"name": n, "derives_from": "", "order": i, "data": wild[n]}
                   for i, n in enumerate(ORDER_NAMES, 1) if wild.get(n)],
    })
    write_json("locations/special_encounters.json", {"game": META["game"], "source": source, "encounters": specials})
    print(f"  {len(ORDER)} places, {sum(map(bool, wild.values()))} with wild tables, {len(specials)} special encounters")


if __name__ == "__main__":
    main()
