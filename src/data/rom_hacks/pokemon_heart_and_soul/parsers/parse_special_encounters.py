"""Gift, static, legendary, trade and egg Pokemon, from the documentation
site's "Gifts & Statics" page.

The mainline route tables include these (PokeAPI reports them as ``gift``,
``gift-egg``, ``static`` and ``npc-trade`` encounter methods), and for a
Nuzlocke they are the encounters that matter most, so they are folded into
the same route rows as the wild tables by the loader.

Input:  the live page, or ``--html`` for a saved copy
Output: ``locations/special_encounters.json``

Each entry: stored route name, species slug, level (0 when the game does not
fix one), method, and the documentation's wording of how it is obtained.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys

import requests
from bs4 import BeautifulSoup

from hns_common import LOCATIONS_DIR, species_name_to_slug

sys.path.insert(0, LOCATIONS_DIR)
from LOCATIONS_ORDERED import ordered_names  # noqa: E402

DOCS_URL = "https://pokemonhns-development.github.io/pokehns-expansion-documentation/statics.html"

CATEGORY_METHODS = {
    "Gift": "gift",
    "Egg": "gift-egg",
    "Odd Egg": "gift-egg",
    "Trade": "npc-trade",
    "Static": "static",
    "Static (shiny)": "static",
    "Legendary": "static",
    "Roaming": "roaming",
}

# Documentation location wording -> stored route name. Interiors resolve to
# the town or area they sit in, the same way the wild tables do.
LOCATION_MAP = {
    "new bark town lab": "new bark town",
    "goldenrod city game corner": "goldenrod city",
    "goldenrod city bills house": "goldenrod city",
    "goldenrod city department store 6f": "goldenrod city",
    "ruins of alph lab": "ruins of alph",
    "dragons den shrine": "dragons den",
    "saffron city silph co": "saffron city",
    "new sinjoh house1": "new sinjoh",
    "cianwood house3": "cianwood city",
    "cianwood pokecenter": "cianwood city",
    "gate goldenrod city route35": "route 35",
    "mt mortar b1f": "mt mortar b1f",
    "akala cave": "akala cave",
    "poni isle": "poni isle",
    "poni cave": "poni cave",
    "ula ula cave 2": "ula ula cave 2",
    "ula ula cave": "ula ula cave",
    "ula ula forest": "ula ula isle",
    "ula ula house": "ula ula isle",
    "akala forest": "akala forest",
    "akala isle": "akala isle",
    "melemele isle": "melemele isle",
    "rocket hideout b2f": "rocket hideout",
    "union cave b2f": "union cave b2f",
    "viridian forest": "viridian forest",
    "vermilion city": "vermilion city",
    "route36": "route 36",
    "lake of rage": "lake of rage",
    "sinjoh ruins arceus room": "sinjoh ruins",
    "sinjoh ruins regice room": "sinjoh ruins regice room",
    "sinjoh ruins regirock room": "sinjoh ruins regirock room",
    "sinjoh ruins regidraco room": "sinjoh ruins",
    "sinjoh ruins regieleki room": "sinjoh ruins",
    "sinjoh ruins regigigas room": "sinjoh ruins",
    "sinjoh ruins registeel room": "sinjoh ruins",
    "seafoam islands b1f": "seafoam islands b1f",
    "seafoam islands secret cave": "seafoam islands",
    "ilex forest": "ilex forest",
    "birth island exterior": "birth island",
    "tin tower roof day": "tin tower",
    "mt moon outside": "mt moon",
    "route19 cave": "route 19",
    "southern island interior": "southern island",
    "whirl islands lugia chamber": "whirl islands",
    "faraway island interior": "faraway island",
    "cerulean cave b2f": "cerulean cave b2f",
    "mt silver 1f moltres room": "mt silver 1f moltres room",
    "embedded tower": "embedded tower",
    "route25": "route 25",
    "route10": "route 10",
    "fuchsia city safari zone entrance": "fuchsia city",
    "pewter city gym": "pewter city",
    "pewter city pokemon center": "pewter city",
    "route10 power plant entrance": "route 10",
    "battle frontier lounge6": "battle frontier",
    "blackthorn city house2": "blackthorn city",
    "violet city house1": "violet city",
    "olivine city house1": "olivine city",
    "violet city pokemon center": "violet city",
    "route34 day care": "route 34",
}


def normalise_location(text: str) -> str:
    return re.sub(r"\s+", " ", text.lower().replace(".", "").replace("'", "")).strip()


def parse(html: str) -> list[dict]:
    soup = BeautifulSoup(html, "html.parser")
    out = []
    for card in soup.select("section.card"):
        name = card.select_one(".mon-name").get_text(" ", strip=True)
        category = card.select_one(".badge").get_text(" ", strip=True)
        fields = {}
        for div in card.select("dl.kv > div"):
            fields[div.dt.get_text(" ", strip=True)] = div.dd.get_text(" ", strip=True)
        method = CATEGORY_METHODS.get(category)
        if method is None:
            print(f"  [WARN] unknown category {category!r} for {name}", file=sys.stderr)
            continue
        raw_location = fields.get("Location", "")
        if raw_location.lower().startswith("roaming"):
            location = None
        else:
            key = normalise_location(raw_location)
            location = LOCATION_MAP.get(key)
            if location is None:
                print(f"  [WARN] unmapped location {raw_location!r} for {name}", file=sys.stderr)
                continue
        level = int(fields["Level"]) if fields.get("Level", "").isdigit() else 0
        out.append({
            "pokemon_name": name,
            "slug": species_name_to_slug(name),
            "category": category,
            "method": method,
            "location": location,
            "location_raw": raw_location,
            "level": level,
            "note": fields.get("How to get it"),
        })
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--html", help="saved copy of statics.html instead of fetching")
    args = ap.parse_args()

    if args.html:
        html = open(args.html, encoding="utf-8").read()
    else:
        html = requests.get(DOCS_URL, timeout=60).text

    entries = parse(html)
    known = set(ordered_names())
    for e in entries:
        loc = e["location"]
        if loc is None:
            continue
        # Derived floors are fine as long as the parent area is listed.
        parent_ok = any(loc == k or loc.startswith(k + " ") for k in known)
        if not parent_ok:
            print(f"  [WARN] {loc!r} is not under any LOCATIONS_ORDERED entry", file=sys.stderr)

    out = {"game": "heart-and-soul", "source": DOCS_URL, "encounters": entries}
    path = os.path.join(LOCATIONS_DIR, "special_encounters.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
    by_method = {}
    for e in entries:
        by_method[e["method"]] = by_method.get(e["method"], 0) + 1
    print(f"wrote {len(entries)} special encounters to {path}: {by_method}", file=sys.stderr)


if __name__ == "__main__":
    main()
