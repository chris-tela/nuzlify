"""Turn Heart & Soul's wild encounter tables into route rows.

Input:  ``source/wild_encounters_hns.json`` (from ``extract_repo_data.py``)
        ``source/map_index.json``
Output: ``locations/location_encounters.json``

Each entry of the output is one ``route`` table row: the stored route name,
the parent it derives from (``""`` for a top-level location) and ``data`` in
the exact shape the tracker stores for the mainline games::

    [
      {"name": "pidgey"}, {"min_level": 2}, {"max_level": 3},
      {"game_name": "heart-and-soul"}, {"region_name": "johto"},
      [{"method": "walk", "rates": {"time-day": 50}, "special": false,
        "special_condition": null}, ...]
    ]

How the numbers are derived
---------------------------
The game picks an encounter slot with fixed odds per method (12 land slots at
20/20/10/10/10/10/5/5/4/4/1/1 %, and so on). A species' rate is the sum of
the odds of every slot it occupies, which is also how the documentation site
and Bulbapedia present the tables.

Time of day: a map can carry a separate night table (``..._hns_Night``).
When it does not, night uses the day table (``OW_TIME_OF_DAY_FALLBACK`` is
``TIME_DAY`` in the game config), and the fallback is per encounter method.
Rates are stored per time only where day and night actually differ;
otherwise they collapse to ``{"default": n}`` like the mainline data.

Rock Smash: the game uses its rock-smash table for headbutt trees too (the
documentation labels it "Rock Smash / Headbutt"), so those slots are emitted
under both methods.

An optional ``--docs-json`` (tables scraped from the documentation site's
encounters page) is compared against the computed tables, so the two
independent readings of the game data must agree before the file is written.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from collections import defaultdict

from hns_common import (
    GAME_SLUG,
    LOCATIONS_DIR,
    REGION_NAME,
    SOURCE_DIR,
    route_name_for_map,
    species_constant_to_slug,
)

sys.path.insert(0, LOCATIONS_DIR)
from LOCATIONS_ORDERED import ordered_names  # noqa: E402

METHOD_NAMES = {
    "land_mons": ["walk"],
    "water_mons": ["surf"],
    "rock_smash_mons": ["rock-smash", "headbutt"],
}
FISHING_METHOD_NAMES = {"old_rod": "old-rod", "good_rod": "good-rod", "super_rod": "super-rod"}
TIME_DAY = "time-day"
TIME_NIGHT = "time-night"


def time_of_entry(base_label: str) -> str | None:
    """Which table an entry is. Mirrors the game's header generator: a label
    containing "Night" is the night table, anything else is day. Tables the
    developers left marked "Unused" are skipped."""
    if "unused" in base_label.lower():
        return None
    return TIME_NIGHT if "night" in base_label.lower() else TIME_DAY


def slot_rates(fields: list[dict]) -> dict[str, list[tuple[str, int]]]:
    """field type -> list of (method, chance) per slot index."""
    out: dict[str, list[tuple[str, int]]] = {}
    for field in fields:
        rates = field["encounter_rates"]
        if field["type"] == "fishing_mons":
            per_slot: list[tuple[str, int]] = [("", 0)] * len(rates)
            for group, idxs in field["groups"].items():
                for i in idxs:
                    per_slot[i] = (FISHING_METHOD_NAMES[group], rates[i])
            out[field["type"]] = per_slot
        else:
            out[field["type"]] = [(field["type"], r) for r in rates]
    return out


def table_rates(table: dict, slots: list[tuple[str, int]], field_type: str) -> dict[tuple[str, str], dict]:
    """(method, slug) -> {"rate": n, "min": lv, "max": lv} for one table."""
    acc: dict[tuple[str, str], dict] = {}
    for i, mon in enumerate(table["mons"]):
        if i >= len(slots):
            break
        slug = species_constant_to_slug(mon["species"])
        if slug is None:
            continue
        slot_method, chance = slots[i]
        methods = METHOD_NAMES.get(field_type, [slot_method])
        for method in methods:
            entry = acc.setdefault((method, slug), {"rate": 0, "min": mon["min_level"], "max": mon["max_level"]})
            entry["rate"] += chance
            entry["min"] = min(entry["min"], mon["min_level"])
            entry["max"] = max(entry["max"], mon["max_level"])
    return acc


def build_map_tables(entries: list[dict], slots: dict) -> dict[str, dict]:
    """map id -> species slug -> {min, max, methods: {method: {time: rate}}}."""
    by_map: dict[str, dict[str, dict]] = defaultdict(dict)
    for e in entries:
        t = time_of_entry(e["base_label"])
        if t is None:
            continue
        by_map[e["map"]][t] = e

    result: dict[str, dict] = {}
    for map_id, tables in by_map.items():
        day = tables.get(TIME_DAY, {})
        night = tables.get(TIME_NIGHT, {})
        species: dict[str, dict] = {}
        for field_type in slots:
            day_table = day.get(field_type)
            # Per-method fallback: a missing night table means night uses day.
            night_table = night.get(field_type) or day_table
            per_time = {}
            if day_table:
                per_time[TIME_DAY] = table_rates(day_table, slots[field_type], field_type)
            if night_table:
                per_time[TIME_NIGHT] = table_rates(night_table, slots[field_type], field_type)
            for time, rates in per_time.items():
                for (method, slug), info in rates.items():
                    sp = species.setdefault(slug, {"min": info["min"], "max": info["max"], "methods": {}})
                    sp["min"] = min(sp["min"], info["min"])
                    sp["max"] = max(sp["max"], info["max"])
                    sp["methods"].setdefault(method, {})[time] = info["rate"]
        result[map_id] = species
    return result


def collapse_rates(times: dict[str, int]) -> dict[str, int]:
    day = times.get(TIME_DAY, 0)
    night = times.get(TIME_NIGHT, 0)
    if day == night:
        return {"default": day}
    return {t: r for t, r in ((TIME_DAY, day), (TIME_NIGHT, night)) if r > 0}


METHOD_ORDER = ["walk", "surf", "old-rod", "good-rod", "super-rod", "rock-smash", "headbutt"]


def to_route_data(species: dict[str, dict]) -> list:
    rows = []
    for slug, sp in species.items():
        methods = []
        for method in sorted(sp["methods"], key=METHOD_ORDER.index):
            methods.append({
                "method": method,
                "rates": collapse_rates(sp["methods"][method]),
                "special": False,
                "special_condition": None,
            })
        rows.append([
            {"name": slug},
            {"min_level": sp["min"]},
            {"max_level": sp["max"]},
            {"game_name": GAME_SLUG},
            {"region_name": REGION_NAME},
            methods,
        ])
    rows.sort(key=lambda r: (r[1]["min_level"], r[0]["name"]))
    return rows


# ---------------------------------------------------------------------------
# Cross-check against the documentation site
# ---------------------------------------------------------------------------
_DOCS_METHODS = {
    "Land": "walk", "Water (Surf)": "surf", "Old Rod": "old-rod", "Good Rod": "good-rod",
    "Super Rod": "super-rod", "Rock Smash / Headbutt": "rock-smash",
}


def _docs_name_to_slug(name: str) -> str:
    from hns_common import species_name_to_slug
    return species_name_to_slug(name)


def _docs_key(name: str) -> str:
    return re.sub(r"[\s.]", "", name.lower())


def cross_check(map_tables: dict[str, dict], docs: list[dict], route_names: dict[str, str]) -> int:
    """Compare per-map rates with the docs tables. Returns mismatch count.

    The docs show a "Night" block only for methods that have their own night
    table; everything else is implicitly the same at night. Species the docs
    list at 0% sit in slots the game never rolls and are ignored.
    """
    from hns_common import map_to_name

    docs_by_key = {_docs_key(d["name"]): d for d in docs}
    mismatches = 0
    checked = 0
    for map_id, species in map_tables.items():
        doc = docs_by_key.get(_docs_key(route_names[map_id])) or docs_by_key.get(_docs_key(map_to_name(map_id)))
        if doc is None:
            print(f"  [docs] no docs table for {map_id} ({route_names[map_id]})", file=sys.stderr)
            continue
        checked += 1
        expected = {TIME_DAY: {}, TIME_NIGHT: {}}
        night_methods: set[str] = set()
        for label, methods in doc["blocks"]:
            time = TIME_NIGHT if label == "Night" else TIME_DAY
            for mname, mons in methods:
                method = _DOCS_METHODS.get(mname)
                if method is None:
                    continue
                if time == TIME_NIGHT:
                    night_methods.add(method)
                for nm, pct, _lv in mons:
                    rate = int(pct.rstrip("%"))
                    if rate == 0:
                        continue
                    key = (method, _docs_name_to_slug(nm))
                    expected[time][key] = expected[time].get(key, 0) + rate
        got = {TIME_DAY: {}, TIME_NIGHT: {}}
        for slug, sp in species.items():
            for method, times in sp["methods"].items():
                if method == "headbutt":
                    continue
                rates = collapse_rates(times)
                day = rates.get("default", rates.get(TIME_DAY, 0))
                night = rates.get("default", rates.get(TIME_NIGHT, 0))
                if day:
                    got[TIME_DAY][(method, slug)] = day
                if night and method in night_methods:
                    got[TIME_NIGHT][(method, slug)] = night
        for time in (TIME_DAY, TIME_NIGHT):
            for key in sorted(set(expected[time]) | set(got[time])):
                if expected[time].get(key) != got[time].get(key):
                    mismatches += 1
                    print(f"  [docs] {route_names[map_id]} {time} {key}: docs={expected[time].get(key)} computed={got[time].get(key)}", file=sys.stderr)
    print(f"docs cross-check: {checked} maps compared, {mismatches} mismatches", file=sys.stderr)
    return mismatches


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--docs-json", help="scraped documentation tables to verify against")
    args = ap.parse_args()

    with open(os.path.join(SOURCE_DIR, "wild_encounters_hns.json"), encoding="utf-8") as f:
        group = json.load(f)["wild_encounter_groups"][0]
    with open(os.path.join(SOURCE_DIR, "map_index.json"), encoding="utf-8") as f:
        map_index = json.load(f)

    slots = slot_rates(group["fields"])
    map_tables = build_map_tables(group["encounters"], slots)

    # Name every encounter map, then merge maps that resolve to the same name.
    sec_counts: dict[str, int] = defaultdict(int)
    for map_id in map_tables:
        sec_counts[map_index[map_id]["mapsec"]] += 1
    route_names: dict[str, str] = {}
    parents: dict[str, str] = {}
    for map_id in map_tables:
        mapsec = map_index[map_id]["mapsec"]
        name, parent = route_name_for_map(map_id, mapsec, sec_counts[mapsec])
        route_names[map_id] = name
        parents[name] = parent

    if args.docs_json:
        with open(args.docs_json, encoding="utf-8") as f:
            docs = json.load(f)
        if cross_check(map_tables, docs, route_names):
            sys.exit("computed tables disagree with the documentation; not writing output")

    merged: dict[str, dict[str, dict]] = {}
    for map_id, species in map_tables.items():
        target = merged.setdefault(route_names[map_id], {})
        for slug, sp in species.items():
            cur = target.setdefault(slug, {"min": sp["min"], "max": sp["max"], "methods": {}})
            cur["min"] = min(cur["min"], sp["min"])
            cur["max"] = max(cur["max"], sp["max"])
            for method, times in sp["methods"].items():
                dst = cur["methods"].setdefault(method, {})
                for t, r in times.items():
                    dst[t] = max(dst.get(t, 0), r)

    known = ordered_names()
    order = {n: i for i, n in reversed(list(enumerate(known)))}
    missing_parents = sorted({parents[n] or n for n in merged} - set(known))
    if missing_parents:
        print(f"  [WARN] locations without a LOCATIONS_ORDERED entry: {missing_parents}", file=sys.stderr)

    routes = []
    for name in sorted(merged, key=lambda n: (order.get(parents[n] or n, 999), n)):
        routes.append({
            "name": name,
            "derives_from": parents[name],
            "order": order.get(parents[name] or name),
            "data": to_route_data(merged[name]),
        })

    out = {
        "game": GAME_SLUG,
        "source": "src/data/wild_encounters.json (pokehns-expansion)",
        "routes": routes,
    }
    os.makedirs(LOCATIONS_DIR, exist_ok=True)
    path = os.path.join(LOCATIONS_DIR, "location_encounters.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1)
    total = sum(len(r["data"]) for r in routes)
    print(f"wrote {len(routes)} routes ({total} species entries) to {path}", file=sys.stderr)


if __name__ == "__main__":
    main()
