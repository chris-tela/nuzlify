"""Parse Drayano's Wild Pokémon pastebin into tracker route rows.

The community sheet's ENCOUNTERS tab is a visual card layout. The official
pastebin is walkthrough-ordered text and is the source for area order plus
grass/surf/rod/radar/honey tables.
"""
from __future__ import annotations

import json
import os
import re
import sys
import urllib.request

from rp_common import (
    GAME_SLUG,
    GAME_TITLE,
    LOCATIONS_DIR,
    REGION_NAME,
    SOURCE_DIR,
    canonical_location,
    collapse_time_rates,
    derives_from,
    location_category,
    normalize_location,
    species_to_slug,
    walkthrough_name,
)

WILD_URL = "https://pastebin.com/raw/BATgGpHa"
WILD_CACHE = os.path.join(SOURCE_DIR, "wild_pokemon.txt")

METHOD_LINE = re.compile(
    r"^(Morning|Day|Night|Surf|Old Rod|Good Rod|Super Rod|Poké Radar|Poke Radar|Honey Tree)\s+(.*)$"
)
SPECIES_RATE = re.compile(r"(.+?)\s*\((\d+)%\)")
LEVELS_LINE = re.compile(
    r"^(?:Wild )?Levels?:\s*(.+)$", re.IGNORECASE
)
LEVEL_RANGE = re.compile(r"(\d+)\s*-\s*(\d+)")
LEVEL_SINGLE = re.compile(r"(\d+)")

WALKING_LEVEL_HINT = re.compile(r"(\d+)\s*-\s*(\d+)\s*\((?:Walking|Cave)\)", re.I)
SURF_LEVEL_HINT = re.compile(r"(\d+)\s*-\s*(\d+)\s*\(Surf", re.I)
HONEY_LEVEL_HINT = re.compile(r"(\d+)\s*\(Honey", re.I)

METHOD_MAP = {
    "morning": ("walk", "time-morning"),
    "day": ("walk", "time-day"),
    "night": ("walk", "time-night"),
    "surf": ("surf", None),
    "old rod": ("old-rod", None),
    "good rod": ("good-rod", None),
    "super rod": ("super-rod", None),
    "poké radar": ("radar", None),
    "poke radar": ("radar", None),
    "honey tree": ("honey-tree", None),
}

ROD_LEVELS = {"old-rod": (10, 10), "good-rod": (25, 25), "super-rod": (50, 50)}


def load_wild_text() -> str:
    if os.path.exists(WILD_CACHE):
        with open(WILD_CACHE, encoding="utf-8") as f:
            return f.read()
    os.makedirs(SOURCE_DIR, exist_ok=True)
    req = urllib.request.Request(WILD_URL, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        text = resp.read().decode("utf-8")
    with open(WILD_CACHE, "w", encoding="utf-8") as f:
        f.write(text)
    return text


def _parse_species_list(blob: str) -> list[tuple[str, int]]:
    blob = blob.strip()
    if not blob or blob == "-":
        return []
    out = []
    for piece in blob.split(","):
        piece = piece.strip()
        m = SPECIES_RATE.search(piece)
        if not m:
            continue
        slug = species_to_slug(m.group(1))
        if slug:
            out.append((slug, int(m.group(2))))
    return out


def _levels_for_method(level_line: str, method: str) -> tuple[int, int] | None:
    if method in ROD_LEVELS:
        return ROD_LEVELS[method]
    if not level_line:
        return None
    if method == "walk":
        m = WALKING_LEVEL_HINT.search(level_line)
        if m:
            return int(m.group(1)), int(m.group(2))
        if "surf" in level_line.lower() and "walk" not in level_line.lower():
            return None
    if method == "surf":
        m = SURF_LEVEL_HINT.search(level_line)
        if m:
            return int(m.group(1)), int(m.group(2))
        if "walk" in level_line.lower() and "surf" not in level_line.lower():
            return None
    if method == "honey-tree":
        m = HONEY_LEVEL_HINT.search(level_line)
        if m:
            n = int(m.group(1))
            return n, n
    ranges = LEVEL_RANGE.findall(level_line)
    singles = [int(x) for x in LEVEL_SINGLE.findall(level_line)]
    if method == "walk" and ranges:
        return int(ranges[0][0]), int(ranges[0][1])
    if method == "surf" and len(ranges) > 1:
        return int(ranges[1][0]), int(ranges[1][1])
    if ranges:
        return int(ranges[0][0]), int(ranges[0][1])
    if singles:
        return singles[0], singles[0]
    return None


def parse_wild_text(text: str) -> list[dict]:
    """Return ordered areas with species/method/rate/level data."""
    lines = [ln.rstrip() for ln in text.splitlines()]
    areas: list[dict] = []
    by_name: dict[str, dict] = {}
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if not line or line.startswith("=") or line.startswith("o-") or line.startswith("|"):
            i += 1
            continue
        if line.startswith("-") or line.startswith("Please") or line.startswith("The "):
            i += 1
            continue
        # An area starts when the next non-empty line is Levels:/====.
        j = i + 1
        while j < len(lines) and not lines[j].strip():
            j += 1
        if j >= len(lines):
            break
        nxt = lines[j].strip()
        level_line = ""
        header_idx = j
        if LEVELS_LINE.match(nxt):
            level_line = nxt
            header_idx = j + 1
            while header_idx < len(lines) and not lines[header_idx].strip():
                header_idx += 1
        if header_idx >= len(lines) or not lines[header_idx].startswith("===="):
            i += 1
            continue
        name = canonical_location(normalize_location(line))
        if name in {"general changes", "area changes"}:
            i = header_idx + 1
            continue
        area = by_name.get(name)
        if area is None:
            area = {
                "name": name,
                "raw": line,
                "level_line": level_line,
                "species": {},
            }
            by_name[name] = area
            areas.append(area)
        elif level_line:
            area["level_line"] = level_line
        k = header_idx + 1
        while k < len(lines):
            body = lines[k].strip()
            if not body:
                k += 1
                continue
            if body.startswith("===="):
                break
            m = METHOD_LINE.match(body)
            if not m:
                # Next area header: a title line not matching a method.
                if not METHOD_LINE.match(body) and not LEVELS_LINE.match(body):
                    break
                k += 1
                continue
            method_label = m.group(1)
            mapped = METHOD_MAP.get(method_label.lower())
            if mapped is None:
                k += 1
                continue
            method, time_key = mapped
            levels = _levels_for_method(area["level_line"], method)
            for slug, rate in _parse_species_list(m.group(2)):
                sp = area["species"].setdefault(slug, {"slug": slug, "min": None, "max": None, "times": {}, "methods": {}})
                if method == "walk" and time_key:
                    walk_times = sp["times"].setdefault("walk", {"time-morning": 0, "time-day": 0, "time-night": 0})
                    walk_times[time_key] = rate
                else:
                    sp["methods"][method] = {"default": rate}
                if levels:
                    lo, hi = levels
                    sp["min"] = lo if sp["min"] is None else min(sp["min"], lo)
                    sp["max"] = hi if sp["max"] is None else max(sp["max"], hi)
            k += 1
        i = k

    out = []
    for area in areas:
        species_rows = []
        for slug, sp in area["species"].items():
            methods = dict(sp["methods"])
            if "walk" in sp["times"]:
                t = sp["times"]["walk"]
                collapsed = collapse_time_rates(
                    t.get("time-morning", 0), t.get("time-day", 0), t.get("time-night", 0)
                )
                if collapsed:
                    methods["walk"] = collapsed
            if not methods:
                continue
            species_rows.append({
                "slug": slug,
                "min": sp["min"] or 1,
                "max": sp["max"] or sp["min"] or 1,
                "methods": methods,
            })
        out.append({
            "name": area["name"],
            "raw": area["raw"],
            "species": species_rows,
        })
    return out


def to_route_data(species: list[dict]) -> list:
    rows = []
    for sp in species:
        methods = []
        for method, rates in sp["methods"].items():
            special = method == "radar"
            methods.append({
                "method": "walk" if method == "radar" else method,
                "rates": rates,
                "special": special,
                "special_condition": "radar" if special else None,
            })
        rows.append([
            {"name": sp["slug"]},
            {"min_level": sp["min"]},
            {"max_level": sp["max"]},
            {"game_name": GAME_SLUG},
            {"region_name": REGION_NAME},
            methods,
        ])
    return rows


def extra_story_locations() -> list[dict]:
    """Gyms and story spots that have trainers/gifts but no wild table."""
    extras = [
        "twinleaf town",  # already in wild (surf); keep for order if missing
        "sandgem town",
        "jubilife city",
        "oreburgh city",
        "oreburgh gym",
        "eterna city",
        "eterna gym",
        "hearthome city",
        "hearthome gym",
        "veilstone city",
        "veilstone gym",
        "pastoria city",
        "pastoria gym",
        "canalave city",
        "canalave gym",
        "snowpoint city",
        "snowpoint gym",
        "sunyshore city",
        "sunyshore gym",
        "pokemon league",
        "spear pillar",
        "distortion world",
        "fullmoon island",
        "newmoon island",
        "flower paradise",
        "hall of origin",
        "acuity cavern",
        "verity cavern",
        "valor cavern",
    ]
    return extras


def build_locations_ordered(areas: list[dict]) -> list[dict]:
    """Platinum-style walkthrough: consecutive floors collapse to one parent.

    Children stay out of the ordered list so the UI attaches them as
    sub-encounters. The same parent may appear again later (Mt. Coronet
    revisits, Route 204 south then north) when something else is in between.
    Towns and gyms are unique and are not re-emitted.
    """
    locations: list[dict] = []
    order = 1
    last_emitted: str | None = None
    emitted: set[str] = set()

    def emit(name: str, *, revisit: bool) -> None:
        nonlocal order, last_emitted
        if not name or name == last_emitted:
            return
        if not revisit and name in emitted:
            return
        locations.append({
            "order": order,
            "name": name,
            "category": location_category(name),
            "part": 1,
        })
        order += 1
        last_emitted = name
        emitted.add(name)

    names = [walkthrough_name(a["name"]) for a in areas]
    # Insert sandgem/jubilife-style towns that the wild doc omits near the start.
    injected = {
        "twinleaf town": ["sandgem town", "jubilife city"],
        "oreburgh city": ["oreburgh gym"],
        "eterna city": ["eterna gym"],
        "hearthome city": ["hearthome gym"],
        "veilstone city": ["veilstone gym"],
        "pastoria city": ["pastoria gym"],
        "canalave city": ["canalave gym"],
        "snowpoint city": ["snowpoint gym"],
        "sunyshore city": ["sunyshore gym"],
        "pokemon league": [],
    }
    for name in names:
        emit(name, revisit=True)
        for extra in injected.get(name, []):
            emit(extra, revisit=False)
    for extra in extra_story_locations():
        emit(extra, revisit=False)
    return locations


def write_outputs(areas: list[dict]) -> None:
    os.makedirs(LOCATIONS_DIR, exist_ok=True)
    locations = build_locations_ordered(areas)
    with open(os.path.join(LOCATIONS_DIR, "locations_ordered.json"), "w", encoding="utf-8") as f:
        json.dump({
            "game": GAME_TITLE,
            "version": "1.3.0",
            "source": WILD_URL,
            "total_locations": len(locations),
            "locations": locations,
        }, f, indent=2)
        f.write("\n")

    routes = []
    for i, area in enumerate(areas):
        name = canonical_location(area["name"])
        routes.append({
            "name": name,
            "derives_from": derives_from(name),
            "order": i,
            "data": to_route_data(area["species"]),
        })
    with open(os.path.join(LOCATIONS_DIR, "location_encounters.json"), "w", encoding="utf-8") as f:
        json.dump({
            "game": GAME_SLUG,
            "source": WILD_URL,
            "routes": routes,
        }, f, indent=1)
        f.write("\n")
    print(f"wrote {len(locations)} locations, {len(routes)} encounter tables")


def main() -> None:
    text = load_wild_text()
    areas = parse_wild_text(text)
    if not areas:
        sys.exit("wild pastebin parsed zero areas")
    write_outputs(areas)


if __name__ == "__main__":
    main()
