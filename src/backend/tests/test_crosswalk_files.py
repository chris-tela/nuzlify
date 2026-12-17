"""The reviewed crosswalk files are valid and complete.

Route names come from snapshots of the local database in tests/data/
(written by scripts/draft_crosswalk.py), so these tests need no database.
"""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from api.route_crosswalk import CROSSWALK_DIR, Crosswalk, validate_crosswalk

SNAPSHOTS = Path(__file__).resolve().parent / "data"
FILES = sorted(p for p in CROSSWALK_DIR.glob("*.json") if not p.name.endswith(".draft.json"))
GROUPS = [p.stem for p in FILES]

# Encounter methods in the app's route data that aren't wild catches.
NON_WILD = {"gift", "gift-egg", "static", "npc-trade", "only-one", "devon-scope"}

# PKHeX encounter tables per group: (class, wild slot fields).
PKHEX_SLOTS = {
    "crystal": ("Encounters2", ["SlotsC"]),
    "emerald": ("Encounters3RSE", ["SlotsE", "SlotsSwarmRSE"]),
    "ruby-sapphire": ("Encounters3RSE", ["SlotsR", "SlotsS", "SlotsSwarmRSE"]),
    "firered-leafgreen": ("Encounters3FRLG", ["SlotsFR", "SlotsLG"]),
    "platinum": ("Encounters4DPPt", ["SlotsPt"]),
    "diamond-pearl": ("Encounters4DPPt", ["SlotsD", "SlotsP"]),
    "heartgold-soulsilver": ("Encounters4HGSS", ["SlotsHG", "SlotsSS"]),
    "black-white": ("Encounters5BW", ["SlotsB", "SlotsW"]),
    "black-2-white-2": ("Encounters5B2W2", ["SlotsB2", "SlotsW2"]),
    "x-y": ("Encounters6XY", ["SlotsX", "SlotsY"]),
    "omega-ruby-alpha-sapphire": ("Encounters6AO", ["SlotsO", "SlotsA"]),
}


def _load(group: str) -> tuple[Crosswalk, dict]:
    cw = Crosswalk.from_dict(json.loads((CROSSWALK_DIR / f"{group}.json").read_text(encoding="utf-8")))
    snap = json.loads((SNAPSHOTS / f"route_names_{group}.json").read_text(encoding="utf-8"))
    return cw, snap


@pytest.mark.parametrize("group", GROUPS)
def test_crosswalk_files_valid(group):
    cw, snap = _load(group)
    assert set(cw.versions) == set(snap)
    errors = validate_crosswalk(cw, {v: d["ordered"] for v, d in snap.items()},
                                {v: list(d["routes"]) for v, d in snap.items()})
    assert errors == []


@pytest.mark.parametrize("group", GROUPS)
def test_every_app_wild_route_is_reachable(group):
    """Reverse check: each app route with wild encounters is the target of
    some location ID or gift, so save imports can mark it."""
    cw, snap = _load(group)
    targeted = {s for e in cw.locations.values() for s in e["slugs"]} | {g.slug for g in cw.gifts}
    for version, data in snap.items():
        missing = [s for s, r in data["routes"].items() if set(r["methods"]) - NON_WILD and s not in targeted]
        assert missing == [], f"{version}: no save location points to {missing}"


@pytest.mark.savegen
@pytest.mark.parametrize("group", GROUPS)
def test_every_wild_location_is_mapped(group):
    """Every location ID with wild encounters in PKHeX's tables resolves to
    something other than 'unmapped', or is recorded as having no app route."""
    from tests import savegen

    cw, _ = _load(group)
    core = savegen.load_pkhex()
    import clr
    import System

    cls, fields = PKHEX_SLOTS[group]
    t = clr.GetClrType(core.SaveUtil).Assembly.GetType(f"PKHeX.Core.{cls}")
    flags = System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Public
    wild = {int(area.Location) for f in fields for area in t.GetField(f, flags).GetValue(None)}
    unmapped = sorted(loc for loc in wild if cw.resolve(loc).kind == "unmapped" and loc not in cw.no_app_route)
    assert unmapped == []


def test_hgss_version_exclusive_rooms():
    cw, _ = _load("heartgold-soulsilver")
    assert "embedded-tower-kyogre-room" not in cw.resolve(232, version="soulsilver").slugs
    assert cw.gift(383, 232, 50, version="soulsilver").slug == "embedded-tower-groundon-room"


def test_known_mappings():
    em, _ = _load("emerald")
    assert em.resolve(0x10).slugs == ["hoenn-route-101"]
    assert em.gift(252, 0x10, 5).slug == "hoenn-route-101"  # Treecko from Birch
    assert em.resolve(254).kind == "non_route"  # in-game trade
    pt, _ = _load("platinum")
    assert pt.resolve(24).slugs[:2] == ["sinnoh-route-209", "lost-tower-1f"]


def test_hgss_cliff_areas_map_to_route_47_sub_areas():
    cw, _ = _load("heartgold-soulsilver")
    assert cw.resolve(228).slugs == ["johto-route-47-inside-cave"]  # Cliff Cave
    assert cw.resolve(234).slugs == ["johto-route-47-cave-gate"]  # Cliff Edge Gate


def test_routes_added_2026_11_12():
    """Emerald Route 134 (was a "Route 13" typo), HGSS Tohjo Falls and Viridian Forest."""
    em, em_snap = _load("emerald")
    assert em.resolve(49).slugs == ["hoenn-route-134"]
    assert set(em.no_app_route) == {202}  # Artisan Cave: postgame, skipped on purpose
    order = em_snap["emerald"]["ordered"]
    assert order.index("hoenn-route-134") == order.index("hoenn-route-133") + 1
    hg, hg_snap = _load("heartgold-soulsilver")
    assert (hg.resolve(223).slugs, hg.resolve(224).slugs) == (["tohjo-falls"], ["viridian-forest"])
    assert hg.no_app_route == {}
    for v in ("heartgold", "soulsilver"):
        order = hg_snap[v]["ordered"]
        assert order[order.index("tohjo-falls") - 1 : order.index("tohjo-falls") + 2] ==             ["kanto-route-27", "tohjo-falls", "kanto-route-26"]
        assert order[order.index("viridian-forest") - 1 : order.index("viridian-forest") + 2] ==             ["kanto-route-2", "viridian-forest", "pewter-city"]


def test_frlg_known_mappings():
    cw, _ = _load("firered-leafgreen")
    assert cw.resolve(101).slugs == ["kanto-route-1"]
    assert cw.resolve(98).slugs == ["fighting-dojo"]  # Saffron City: only the Dojo gifts
    assert cw.gift(1, 88, 5).slug == "pallet-town"  # Bulbasaur from Oak
    assert cw.gift(129, 104, 5).slug == "kanto-route-4-pokemon-center"  # Magikarp salesman
    assert cw.gift(123, 94, 25, version="firered").slug == "celadon-city-prize-corner"
    assert cw.gift(123, 94, 25, version="leafgreen") is None  # Scyther is FireRed only
    assert 150 in cw.no_app_route  # Kindle Road: the app has no Sevii outer areas


def test_rs_known_mappings():
    cw, _ = _load("ruby-sapphire")
    assert cw.resolve(0x10).slugs == ["hoenn-route-101"]
    assert cw.gift(383, 72, 45, version="ruby").slug == "cave-of-origin-b4f"
    assert cw.gift(383, 72, 45, version="sapphire") is None  # Groudon is Ruby only
    assert cw.gift(101, 66, 30) is None  # Hideout Electrode: no app route, not New Mauville
    assert 66 in cw.no_app_route
    assert cw.resolve(73).kind == "non_route"  # Southern Island (Eon Ticket event)
    assert cw.resolve(45).slugs == ["hoenn-route-130", "mirage-island"]  # Wynaut stored under Route 130


def test_dp_known_mappings():
    cw, _ = _load("diamond-pearl")
    assert cw.resolve(16).slugs == ["sinnoh-route-201"]
    assert cw.resolve(24).slugs[:2] == ["sinnoh-route-209", "lost-tower-1f"]  # Lost Tower under Route 209
    assert cw.resolve(10).slugs == ["hearthome-city"]
    assert cw.gift(387, 76, 5).slug == "lake-verity-before-galactic-intervention"  # Turtwig
    assert cw.gift(483, 51, 47, version="diamond").slug == "spear-pillar"
    assert cw.gift(483, 51, 47, version="pearl") is None  # Dialga is Diamond only
    assert 40 in cw.no_app_route  # Route 225: not in the app's DP list


def test_bw_known_mappings():
    cw, _ = _load("black-white")
    assert cw.resolve(14).slugs == ["unova-route-1"]
    assert cw.resolve(32).slugs == ["the-dreamyard", "dreamyard-b1f"]
    assert cw.resolve(73).slugs == ["unova-victory-road-4f-middle-room"]  # Trial Chamber
    assert cw.gift(511, 32, 10).slug == "the-dreamyard"  # Pansage from the Dreamyard girl
    assert cw.gift(643, 45, 50, version="black").slug == "dragonspiral-tower-7f"  # where the app places it
    assert cw.gift(643, 45, 50, version="white") is None
    assert 51 in cw.no_app_route  # White Forest


def test_b2w2_known_mappings():
    cw, _ = _load("black-2-white-2")
    assert cw.resolve(124).slugs == ["unova-route-19"]
    assert cw.resolve(18).slugs == ["unova-route-5"]  # grottos are met as 143, not the route
    assert "unova-route-5-hidden-grotto" in cw.resolve(143).slugs
    assert cw.resolve(40).slugs == cw.resolve(134).slugs == ["unova-victory-road-7f"]  # fold
    assert cw.gift(495, 117, 5).slug == "aspertia-city"  # Snivy
    assert cw.gift(485, 132, 68).slug == "reversal-mountain-b1f"
    assert cw.gift(551, 34, 22) is None  # not pointed at an unrelated route
    assert 14 in cw.no_app_route  # Route 1: postgame, not in the app's B2W2 list


def test_xy_known_mappings():
    cw, _ = _load("x-y")
    assert cw.resolve(12).slugs == ["kalos-route-2"]
    assert cw.gift(650, 10, 5).slug == "aquacorde-town"  # Chespin
    assert cw.gift(696, 44, 20).slug == "glittering-cave"  # Tyrunt, where the app lists it
    assert cw.gift(716, 138, 50).slug == "team-flare-secret-hq"
    assert 148 in cw.no_app_route  # Friend Safari
    assert cw.resolve(98).slugs == ["pokémon-village"]


def test_oras_known_mappings():
    cw, _ = _load("omega-ruby-alpha-sapphire")
    assert cw.resolve(204).slugs == ["hoenn-route-101"]
    assert cw.gift(258, 204, 5).slug == "hoenn-route-101"  # Mudkip from Birch
    assert cw.gift(374, 196, 1).slug == "mossdeep-city-stevens-house"  # Beldum
    assert cw.resolve(186).kind == "unmapped" and 186 in cw.no_app_route  # Slateport water, not the contest hall
    assert cw.gift(383, 296, 45, version="omega-ruby").slug == "cave-of-origin-b4f"
    assert cw.gift(383, 296, 45, version="alpha-sapphire") is None


def test_crystal_known_mappings():
    cw, _ = _load("crystal")
    assert cw.resolve(2).slugs == ["johto-route-29"]
    assert cw.resolve(48).slugs == ["kanto-route-1"]
    assert cw.resolve(46).slugs[0] == "mt-silver-2f"
    assert cw.gift(155, 1, 5).slug == "new-bark-town"  # Cyndaquil from Elm
    assert cw.gift(245, 23, 40).slug == "bell-tower-1f"  # Suicune
    assert cw.resolve(127).kind == "non_route"  # (Event)
    assert 93 in cw.no_app_route  # Tohjo Falls: added for HGSS only
