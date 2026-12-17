"""Tests for scripts/export_public_maps.py (the public route map snapshot).

The script is a plain file under scripts/, so it is loaded by path. Only its
pure functions are tested here; nothing touches a database.
"""
import importlib.util
import json
import re
from pathlib import Path
from types import SimpleNamespace

import pytest

REPO = Path(__file__).resolve().parents[3]
_SPEC = importlib.util.spec_from_file_location(
    "export_public_maps", REPO / "scripts" / "export_public_maps.py"
)
epm = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(epm)


def _row(name, method="walk", rates=None, special=False, game="heartgold", lo=2, hi=4):
    return [
        {"name": name},
        {"min_level": lo},
        {"max_level": hi},
        {"game_name": game},
        {"region_name": "johto"},
        [{"method": method, "rates": rates or {"default": 50}, "special": special, "special_condition": None}],
    ]


def _route(name, data, derives_from=None):
    return {"name": name, "derives_from": derives_from, "data": data}


ROUTE_MAP_FILE = {
    "mapId": "heartgold-soulsilver",
    "name": "HeartGold / SoulSilver",
    "norates": False,
    "regions": [
        {
            "id": "johto",
            "nodes": [
                {"key": "Route 29", "label": "Route 29", "type": "route"},
                {"key": "New Bark Town", "label": "New Bark Town", "type": "town"},
            ],
            "match": {
                "johto route 29": {"nodes": ["Route 29"], "sub": False},
                "new bark town": {"nodes": ["New Bark Town"], "sub": False},
                "professor elms lab": {"nodes": ["New Bark Town"], "sub": True},
            },
        }
    ],
}

META = {
    "title": "HeartGold & SoulSilver",
    "versions": [("heartgold", "HeartGold"), ("soulsilver", "SoulSilver")],
    "group": "Gen IV",
    "guide": "/guides/heartgold-soulsilver",
}


def _versions():
    hg = {
        "name": "heartgold",
        "locations_ordered": ["new-bark-town", "johto-route-29", "professor-elms-lab", "dark-cave", "dark-cave"],
        "routes": [
            _route("johto-route-29", [_row("pidgey"), _row("sentret")]),
            _route("dark-cave-b1f", [_row("zubat", game="heartgold")], derives_from="dark-cave"),
            _route("dark-cave-1f", [_row("geodude")], derives_from="Dark-Cave"),
            _route("dark-cave", [_row("wobbuffet", method="gift")]),
        ],
    }
    ss = {
        "name": "soulsilver",
        "locations_ordered": ["new-bark-town", "johto-route-29", "ss-only-place", "dark-cave"],
        "routes": [
            _route("johto-route-29", [_row("pidgey", game="soulsilver"), _row("hoothoot", game="soulsilver")]),
            _route("ss-only-place", [_row("spinarak", game="soulsilver")]),
        ],
    }
    return [hg, ss]


def _build():
    return epm.build_map_snapshot(
        "heartgold-soulsilver", META, _versions(), ROUTE_MAP_FILE, {"pidgey": "pidgey"}, "2026-12-01"
    )


def _place(snap, name):
    return next(p for p in snap["places"] if p["name"] == name)


def test_version_map_matches_mapids_ts():
    src = (REPO / "src/frontend/src/features/routeMap/mapIds.ts").read_text(encoding="utf-8")
    body = src.split("VERSION_TO_MAP")[1].split("};")[0]
    pairs = re.findall(r"'?([\w-]+)'?:\s*'([\w-]+)'", body)
    assert dict(pairs) == epm.VERSION_TO_MAP


def test_every_map_has_meta():
    assert set(epm.MAPS) == set(epm.VERSION_TO_MAP.values())
    for map_id, meta in epm.MAPS.items():
        versions = [v for v, m in epm.VERSION_TO_MAP.items() if m == map_id]
        assert [v for v, _ in meta["versions"]] == versions
        assert meta["group"]


def test_map_titles_come_from_route_map_names():
    rm = json.loads((REPO / "src/frontend/public/route-maps/heartgold-soulsilver.json").read_text(encoding="utf-8"))
    assert epm.map_title(rm) == "HeartGold & SoulSilver"
    assert epm.version_labels("heartgold-soulsilver", rm) == ["HeartGold", "SoulSilver"]
    rm2 = json.loads((REPO / "src/frontend/public/route-maps/bb2-vw2-redux.json").read_text(encoding="utf-8"))
    assert epm.version_labels("bb2-vw2-redux", rm2) == ["Blaze Black 2 Redux", "Volt White 2 Redux"]


def test_non_wild_methods_pinned():
    assert epm.NON_WILD_METHODS == {
        "gift", "gift-egg", "npc-trade", "static", "pokeflute", "squirt-bottle", "wailmer-pail", "devon-scope",
    }


def test_is_wild_row():
    assert epm.is_wild_row(_row("pidgey"))
    assert not epm.is_wild_row(_row("eevee", method="gift"))
    assert not epm.is_wild_row(_row("snorlax", method="pokeflute"))
    assert epm.is_wild_row(_row("mareep", method="walk", special=True))  # swarms and radio still are wild


def test_slugify_accents_spaces_parens():
    assert epm.slugify("mr-pokémons-house") == "mr-pokemons-house"
    assert epm.slugify("route 104 (south)") == "route-104-south"
    assert epm.slugify("mr. pokemon's house") == "mr-pokemon-s-house"
    assert epm.slugify("johto-route-29") == "johto-route-29"


def test_unique_slugs():
    assert epm.unique_slugs(["Route 1", "route-1", "route 2"]) == ["route-1", "route-1-2", "route-2"]


def test_norm_key_fixtures():
    cases = json.loads((REPO / "scripts/route_map/normkey-fixtures.json").read_text(encoding="utf-8"))
    for raw, plain, stripped in cases:
        assert epm.norm_key(raw, False) == plain
        assert epm.norm_key(raw, True) == stripped


def test_format_route_name():
    assert epm.format_route_name("kanto-route-1") == "Kanto Route 1"
    assert epm.format_route_name("route 1") == "Route 1"
    assert epm.format_route_name("union-cave-b1f") == "Union Cave B1F"


def test_family_keys_pidgey_and_eevee():
    mons = [
        SimpleNamespace(name="pidgey", evolution_data=[{"evolves_to": {"species": "pidgeotto"}}]),
        SimpleNamespace(name="pidgeotto", evolution_data=[{"evolves_to": {"species": "pidgeot"}}]),
        SimpleNamespace(name="pidgeot", evolution_data=None),
        SimpleNamespace(name="eevee", evolution_data=[{"evolves_to": {"species": "vaporeon"}}]),
        SimpleNamespace(name="vaporeon", evolution_data=[]),
    ]
    keys = epm.family_keys(mons, ["pidgeot", "pidgeotto", "vaporeon", "ditto"])
    assert keys == {"pidgeot": "pidgey", "pidgeotto": "pidgey", "vaporeon": "eevee", "ditto": "ditto"}


def test_place_order_dedupes_revisits():
    names = [p["name"] for p in _build()["places"]]
    assert names.count("dark-cave") == 1
    assert names[:4] == ["new-bark-town", "johto-route-29", "professor-elms-lab", "dark-cave"]


def test_pair_union_order():
    snap = _build()
    assert [p["name"] for p in snap["places"]][-1] == "ss-only-place"
    assert [p["order"] for p in snap["places"]] == list(range(len(snap["places"])))


def test_area_order_place_first_then_derived_sorted():
    cave = _place(_build(), "dark-cave")
    assert [a["name"] for a in cave["areas"]] == ["dark-cave", "dark-cave-1f", "dark-cave-b1f"]
    assert cave["areas"][2]["label"] == "Dark Cave B1F"
    assert cave["hasWild"] is True  # floors make the cave wild even though its own row is a gift


def test_version_exclusive_area_has_empty_list():
    cave = _place(_build(), "dark-cave")
    assert cave["areas"][1]["encounters"]["soulsilver"] == []
    route = _place(_build(), "johto-route-29")
    assert [r[0]["name"] for r in route["areas"][0]["encounters"]["soulsilver"]] == ["pidgey", "hoothoot"]


def test_place_without_rows():
    town = _place(_build(), "new-bark-town")
    assert town["areas"] == [] and town["hasWild"] is False


def test_label_from_map_node():
    snap = _build()
    assert _place(snap, "johto-route-29")["label"] == "Route 29"
    assert _place(snap, "johto-route-29")["slug"] == "johto-route-29"
    # a sub-area of a node keeps its own name
    assert _place(snap, "professor-elms-lab")["label"] == "Professor Elms Lab"
    assert _place(snap, "ss-only-place")["label"] == "Ss Only Place"


def test_snapshot_header():
    snap = _build()
    assert snap["mapId"] == "heartgold-soulsilver"
    assert snap["title"] == "HeartGold & SoulSilver"
    assert snap["versions"] == [{"name": "heartgold", "label": "HeartGold"}, {"name": "soulsilver", "label": "SoulSilver"}]
    assert snap["norates"] is False and snap["group"] == "Gen IV"
    assert snap["families"] == {"pidgey": "pidgey"}


def test_stable_output():
    assert epm.dump_json(_build()) == epm.dump_json(_build())


SITEMAP = """<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://nuzlify.com/</loc>
    <lastmod>2026-08-28</lastmod>
  </url>
  <url>
    <loc>https://nuzlify.com/maps/old</loc>
    <lastmod>2026-01-01</lastmod>
  </url>
</urlset>
"""


def test_update_sitemap_keeps_other_entries():
    out = epm.update_sitemap(SITEMAP, ["https://nuzlify.com/maps", "https://nuzlify.com/maps/x"], "2026-12-01")
    assert "<loc>https://nuzlify.com/</loc>\n    <lastmod>2026-08-28</lastmod>" in out
    assert "maps/old" not in out
    assert out.count("<url>") == 3
    assert out.rstrip().endswith("</urlset>")
    assert epm.update_sitemap(out, ["https://nuzlify.com/maps", "https://nuzlify.com/maps/x"], "2026-12-01") == out


def test_refuses_non_local_host():
    with pytest.raises(SystemExit):
        epm.require_local_host("db.example.supabase.co")
    epm.require_local_host("localhost")


def test_label_of_a_place_drawn_in_pieces_drops_the_piece_name():
    rm = {
        "regions": [
            {
                "nodes": [
                    {"key": "Route 2 (West)", "label": "Route 2 (West)"},
                    {"key": "Route 2 (East)", "label": "Route 2 (East)"},
                    {"key": "Route 3", "label": "Route 3 (Mt. Moon side)"},
                ],
                "match": {
                    "kanto route 2": {"nodes": ["Route 2 (West)", "Route 2 (East)"], "sub": False},
                    "kanto route 3": {"nodes": ["Route 3"], "sub": False},
                },
            }
        ]
    }
    labels = epm._node_labels(rm)
    assert labels["kanto route 2"] == "Route 2"
    # one node: its label as drawn
    assert labels["kanto route 3"] == "Route 3 (Mt. Moon side)"


def test_places_sharing_a_node_keep_their_own_names():
    # several places drawn on one node ("Pinwheel Forest Inside" / "Outside", "Verity Lakefront" by Lake Verity)
    # must not all take the node's label: that gives two pages the same title and h1
    rm = {
        "regions": [
            {
                "nodes": [
                    {"key": "Pinwheel Forest", "label": "Pinwheel Forest"},
                    {"key": "Rumination Field", "label": "Rumination Field"},
                    {"key": "Lake Verity", "label": "Lake Verity"},
                    {"key": "Route 29", "label": "Route 29"},
                ],
                "match": {
                    "pinwheel forest inside": {"nodes": ["Pinwheel Forest", "Rumination Field"], "sub": False},
                    "pinwheel forest outside": {"nodes": ["Pinwheel Forest", "Rumination Field"], "sub": False},
                    "pinwheel forest": {"nodes": ["Pinwheel Forest"], "sub": False},
                    "verity lakefront": {"nodes": ["Lake Verity"], "sub": False},
                    "sinnoh lake verity": {"nodes": ["Lake Verity"], "sub": False},
                    "johto route 29": {"nodes": ["Route 29"], "sub": False},
                },
            }
        ]
    }
    labels = epm._node_labels(rm)
    assert "pinwheel forest inside" not in labels and "pinwheel forest outside" not in labels
    assert labels["pinwheel forest"] == "Pinwheel Forest"
    assert "verity lakefront" not in labels
    assert labels["sinnoh lake verity"] == "Lake Verity"
    assert labels["johto route 29"] == "Route 29"


def test_place_labels_unique_in_committed_snapshots():
    out = REPO / "src" / "frontend" / "public" / "map-data"
    for f in sorted(out.glob("*.json")):
        if f.name == "index.json":
            continue
        snap = json.loads(f.read_text(encoding="utf-8"))
        labels = [p["label"] for p in snap["places"]]
        dupes = sorted({x for x in labels if labels.count(x) > 1})
        assert dupes == [], f"{f.name}: {dupes}"


@pytest.mark.parametrize("name", [
    "unova-victory-road-unknown-area-53",
    "unova-victory-road-1f-unknown-room",
    "johto-safari-zone-zone-desert",
    "hoenn-altering-cave-a",
    "hoenn-altering-cave-i",
    "resort-area-area",
])
def test_junk_area_names(name):
    assert epm.is_junk_area(name)


@pytest.mark.parametrize("name", [
    "altering-cave", "johto-safari-zone-desert", "resort-area", "dark-cave-b1f", "kanto-safari-zone-area-1-east",
])
def test_real_area_names_kept(name):
    assert not epm.is_junk_area(name)


def test_junk_derived_areas_left_out_of_the_snapshot():
    versions = _versions()
    versions[0]["routes"] += [
        _route("dark-cave-unknown-area-7", [_row("onix")], derives_from="dark-cave"),
        _route("dark-cave-area", [_row("onix")], derives_from="dark-cave"),
    ]
    snap = epm.build_map_snapshot("heartgold-soulsilver", META, versions, ROUTE_MAP_FILE, {}, "2026-12-01")
    names = [a["name"] for a in _place(snap, "dark-cave")["areas"]]
    assert "dark-cave-unknown-area-7" not in names
    assert names == ["dark-cave", "dark-cave-1f", "dark-cave-area", "dark-cave-b1f"]
