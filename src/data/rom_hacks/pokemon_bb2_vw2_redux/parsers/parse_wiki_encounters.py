"""Parse wiki wild-area markdown into tracker route rows."""
from __future__ import annotations

import os
import re
from collections import defaultdict

from redux_common import (
    BOTH_SLUGS,
    EXCLUSIVE_PAIRS,
    LOCATIONS_DIR,
    METHOD_MAP,
    REGION_NAME,
    SEASON_RATE_KEY,
    SEASONS,
    dump_json,
    location_category,
    normalize_location,
    parse_mkdocs_nav,
    read_wiki,
    species_to_slug,
    wiki_docs_dir,
)

SEASON_HEAD = re.compile(r"^##\s+(Spring|Summer|Autumn|Winter)\s*$", re.I | re.M)
METHOD_TD = re.compile(
    r"<td[^>]*>\s*(?:<[^>]+>\s*)*([^<]+?)\s*(?:</[^>]+>\s*)*</td>",
    re.I,
)
CELL_NAME = re.compile(r"<a\s+href=\"[^\"]+\">\s*([^<]+?)\s*</a>", re.I)
CELL_LEVEL = re.compile(r"Lv:\s*(\d+)(?:\s*-\s*(\d+))?", re.I)
CELL_PCT = re.compile(r"(\d+(?:\.\d+)?)\s*%")
ROW_RE = re.compile(r"<tr>(.*?)</tr>", re.I | re.S)
TD_RE = re.compile(r"<td\b([^>]*)>(.*?)</td>", re.I | re.S)


def method_key(raw: str) -> str | None:
    label = re.sub(r"\s+", " ", raw).strip().lower()
    label = label.replace("&nbsp;", " ").strip()
    if not label:
        return None
    return METHOD_MAP.get(label, None)


def parse_level(text: str) -> tuple[int, int]:
    m = CELL_LEVEL.search(text)
    if not m:
        return 1, 1
    lo = int(m.group(1))
    hi = int(m.group(2) or m.group(1))
    return lo, hi


def parse_species_cell(html: str) -> dict | None:
    if not html or "pokemons/" not in html.lower() and not CELL_NAME.search(html):
        return None
    name_m = CELL_NAME.search(html)
    if not name_m:
        return None
    name = name_m.group(1).strip()
    slug = species_to_slug(name)
    if not slug:
        return None
    lo, hi = parse_level(html)
    pct_m = CELL_PCT.search(html)
    pct = float(pct_m.group(1)) if pct_m else 0.0
    return {"name": slug, "display": name, "min_level": lo, "max_level": hi, "rate": pct}


def parse_season_table(html: str) -> list[dict]:
    """Flatten one season's encounter table into slot dicts."""
    slots: list[dict] = []
    current_method = None
    for row_html in ROW_RE.findall(html):
        cells = TD_RE.findall(row_html)
        if not cells:
            continue
        start = 0
        first_attrs, first_body = cells[0]
        if re.search(r"rowspan\s*=", first_attrs, re.I) or method_key(re.sub(r"<[^>]+>", "", first_body)):
            mk = method_key(re.sub(r"<[^>]+>", " ", first_body))
            if mk:
                current_method = mk
                start = 1
        if not current_method:
            continue
        for _attrs, body in cells[start:]:
            parsed = parse_species_cell(body)
            if parsed:
                parsed["method"] = current_method
                slots.append(parsed)
    return slots


def split_seasons(markdown: str) -> dict[str, str]:
    parts = SEASON_HEAD.split(markdown)
    # split keeps the season names: [pre, Spring, table, Summer, table, ...]
    out: dict[str, str] = {}
    if len(parts) == 1:
        out["default"] = markdown
        return out
    i = 1
    while i + 1 < len(parts):
        season = parts[i].strip().lower()
        out[season] = parts[i + 1]
        i += 2
    return out


def expand_exclusives(slot: dict) -> list[tuple[str, dict]]:
    """Return (game_slug, slot) pairs. Exclusive species get a counterpart."""
    slug = slot["name"]
    pair = EXCLUSIVE_PAIRS.get(slug)
    if not pair:
        return [(g, dict(slot)) for g in BOTH_SLUGS]
    this_game, other_slug, other_game = pair
    other = dict(slot)
    other["name"] = other_slug
    other["display"] = other_slug.replace("-", " ").title()
    return [(this_game, dict(slot)), (other_game, other)]


def merge_rates(slots_by_season: dict[str, list[dict]]) -> list[dict]:
    """Collapse identical four-season rows to default; else season-* keys."""
    # key: (game, species, method, min, max)
    grouped: dict[tuple, dict[str, float]] = defaultdict(lambda: {})
    display: dict[tuple, str] = {}
    for season, slots in slots_by_season.items():
        rate_key = SEASON_RATE_KEY.get(season, "default")
        for slot in slots:
            for game, expanded in expand_exclusives(slot):
                key = (game, expanded["name"], expanded["method"], expanded["min_level"], expanded["max_level"])
                grouped[key][rate_key] = grouped[key].get(rate_key, 0.0) + expanded["rate"]
                display[key] = expanded.get("display") or expanded["name"]

    rows = []
    for key, rates in grouped.items():
        game, name, method, lo, hi = key
        values = [rates.get(SEASON_RATE_KEY[s]) for s in SEASONS]
        present = [v for v in values if v is not None]
        if len(present) == 4 and len(set(present)) == 1:
            rate_obj = {"default": present[0]}
        else:
            rate_obj = {k: v for k, v in rates.items() if v}
            if not rate_obj:
                continue
        rows.append({
            "game_name": game,
            "name": name,
            "method": method,
            "min_level": lo,
            "max_level": hi,
            "rates": rate_obj,
        })
    return rows


def slot_to_route_entry(slot: dict) -> list:
    return [
        {"name": slot["name"]},
        {"min_level": slot["min_level"]},
        {"max_level": slot["max_level"]},
        {"game_name": slot["game_name"]},
        {"region_name": REGION_NAME},
        [{
            "method": slot["method"],
            "rates": slot["rates"],
            "special": False,
            "special_condition": None,
        }],
    ]


def parse_wild_area(markdown: str) -> list[dict]:
    seasons = split_seasons(markdown)
    by_season: dict[str, list[dict]] = {}
    if set(seasons) <= {"default"}:
        by_season["spring"] = parse_season_table(seasons.get("default", markdown))
        for s in SEASONS[1:]:
            by_season[s] = list(by_season["spring"])
    else:
        for season in SEASONS:
            table = seasons.get(season, "")
            by_season[season] = parse_season_table(table)
    return merge_rates(by_season)


def wild_area_order() -> list[tuple[str, str]]:
    mkdocs = os.path.join(os.path.dirname(wiki_docs_dir()), "mkdocs.yml")
    with open(mkdocs, encoding="utf-8") as f:
        text = f.read()
    items = parse_mkdocs_nav(text, "Wild Areas")
    return [(title, rel) for title, rel in items if rel.startswith("wildareas/")]


def parse_all_wild_areas() -> tuple[list[dict], list[dict]]:
    ordered = []
    routes = []
    for i, (title, rel) in enumerate(wild_area_order(), start=1):
        name = normalize_location(title)
        ordered.append({
            "order": i,
            "name": name,
            "category": location_category(name),
            "source": rel,
        })
        md = read_wiki(rel)
        slots = parse_wild_area(md)
        routes.append({
            "name": name,
            "derives_from": "",
            "order": i,
            "data": [slot_to_route_entry(s) for s in slots],
        })
    return ordered, routes


def main() -> None:
    ordered, routes = parse_all_wild_areas()
    dump_json(os.path.join(LOCATIONS_DIR, "locations_ordered.json"), {
        "game": "blaze-black-2-redux / volt-white-2-redux",
        "version": "1.4.1",
        "source": "wiki docs/wildareas in mkdocs.yml order",
        "total_locations": len(ordered),
        "locations": ordered,
    })
    dump_json(os.path.join(LOCATIONS_DIR, "location_encounters.json"), {
        "game": "blaze-black-2-redux / volt-white-2-redux",
        "source": "https://github.com/SmilingZero/BlazeBlack2ReduxWiki",
        "routes": routes,
    })
    n_slots = sum(len(r["data"]) for r in routes)
    print(f"wrote {len(routes)} locations, {n_slots} encounter slots")


if __name__ == "__main__":
    main()
