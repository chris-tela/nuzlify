"""Write scripts/route_map/location_lists.json: for each map id, the raw location list the map layouts were traced
against (scripts/route_map/mock/lists.json, region markers included) and the app slug for every non-marker entry.

Mainline slugs come from utils.get_region_locations_ordered, the same function populate.py uses to fill
Version.locations_ordered. Hack slugs are the raw names: the hack populate scripts store the location names as-is.
The app matches live locations_ordered at runtime, so these slugs only seed the map's name lookup.

Reads repo files only; never opens a database connection.

Usage: python scripts/route_map/dump_location_lists.py
"""
import contextlib
import io
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path[:0] = [os.path.join(REPO, "src", "backend")]
import utils  # noqa: E402  (backend utils: location lists + slug function, no DB access)

# map id -> (list key in lists.json, region for mainline slugs, or None for a hack)
GAMES = {
    "red-blue": ("RED_BLUE", "kanto"), "yellow": ("YELLOW", "kanto"),
    "gold-silver": ("GOLD_SILVER", "johto"), "crystal": ("CRYSTAL", "johto"),
    "ruby-sapphire": ("RUBY_SAPPHIRE", "hoenn"), "emerald": ("EMERALD", "hoenn"),
    "firered-leafgreen": ("FIRERED_LEAFGREEN", "kanto"), "diamond-pearl": ("DIAMOND_PEARL", "sinnoh"),
    "platinum": ("PLATINUM", "sinnoh"), "heartgold-soulsilver": ("HEARTGOLD_SOULSILVER", "johto"),
    "black-white": ("BLACK_WHITE", "unova"), "black-2-white-2": ("BLACK_2_WHITE_2", "unova"),
    "x-y": ("X_Y", "kalos"), "sun-moon": ("SUN_MOON", "alola"),
    "ultra-sun-ultra-moon": ("ULTRA_SUN_ULTRA_MOON", "alola"),
    "omega-ruby-alpha-sapphire": ("OMEGA_RUBY_ALPHA_SAPPHIRE", "hoenn"),
    "heart-and-soul": ("HEART_AND_SOUL", None), "renegade-platinum": ("RENEGADE_PLATINUM", None),
    "emerald-kaizo": ("EMERALD_KAIZO", None), "bb2-vw2-redux": ("BB2_VW2_REDUX", None),
    "unbound": ("UNBOUND", None), "run-and-bun": ("RUN_AND_BUN", None),
}


def main() -> None:
    lists = json.load(open(os.path.join(HERE, "mock", "lists.json"), encoding="utf-8"))
    out = {}
    for map_id, (key, region) in GAMES.items():
        raw = lists[key]
        entries = [x for x in raw if not x.startswith("[")]
        if region is None:
            slugs = list(entries)
        else:
            # the mock list can be newer than utils' copy (pending location-list additions), so slug the mock list
            # itself with the app's own slug function
            utils._ROUTE_MAP_LIST = raw
            with contextlib.redirect_stdout(io.StringIO()):
                slugs = utils.get_region_locations_ordered("_ROUTE_MAP_LIST", region)
        assert len(slugs) == len(entries), f"{map_id}: {len(slugs)} slugs vs {len(entries)} list entries"
        out[map_id] = {"list": raw, "slugs": slugs}
        print(f"{map_id} {len(entries)} entries")
    with open(os.path.join(HERE, "location_lists.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
