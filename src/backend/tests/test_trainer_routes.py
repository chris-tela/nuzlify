"""Trainer -> met-location tables from the pret decomps.

Expected values were read from the decomp sources before writing each assert:
the map's map.json / header.json / map_headers.h gives the map section, and
its index is the met-location ID the location crosswalks use.
"""
from __future__ import annotations

import json

import pytest

from api.route_crosswalk import load_crosswalk
from api.trainer_routes import TRAINER_ROUTES_DIR, trainer_routes, trainer_slugs

GROUPS = ["emerald", "ruby-sapphire", "firered-leafgreen", "platinum", "heartgold-soulsilver"]
# Keyed by event flag, valued by app route slug ("slugs"; no crosswalk at run time).
SLUG_GROUPS = ["red-blue", "yellow", "gold-silver", "crystal"]


def test_emerald_calvin_on_route_102():
    # pokeemerald: TRAINER_CALVIN_1 = 318; Route102/map.json MAPSEC_ROUTE_102 = 17.
    assert trainer_routes("emerald")[318] == 0x11


def test_ruby_sapphire_version_grunts_share_the_hideout():
    # pokeruby constants/version.inc: the hideout grunt is GRUNT_1 (2) in
    # Sapphire and GRUNT_28 (567) in Ruby; both battled in the Hideout (66).
    table = trainer_routes("ruby-sapphire")
    assert table[318] == 0x11
    assert table[2] == table[567] == 66


def test_firered_ben_on_route_3():
    # pokefirered: TRAINER_YOUNGSTER_BEN = 89, scripted in data/scripts/trainers.inc
    # and placed by Route3/map.json (MAPSEC_ROUTE_3 = 103).
    assert trainer_routes("firered-leafgreen")[89] == 103


def test_platinum_tristan_on_route_202():
    # pokeplatinum: TRAINER_YOUNGSTER_TRISTAN is line 1 of generated/trainers.txt;
    # route_202/header.json -> LocationNames_Text_Route202 = index 17.
    assert trainer_routes("platinum")[1] == 17
    assert load_crosswalk("platinum").resolve(17).slugs == ["sinnoh-route-202"]


def test_hgss_joey_on_route_30():
    # pokeheartgold: TRAINER_YOUNGSTER_JOEY = 8 in 031_R30.json; MAPSEC_ROUTE_30 = 178.
    assert trainer_routes("heartgold-soulsilver")[8] == 178
    assert load_crosswalk("heartgold-soulsilver").resolve(178).slugs == ["johto-route-30"]


def test_crystal_joey_flag_on_route_30():
    # pokecrystal: EVENT_BEAT_YOUNGSTER_JOEY replays to flag 1449 (constants/
    # event_flags.asm); maps/Route30.asm battles him; maps.asm gives Route30
    # LANDMARK_ROUTE_30 = 4, which the Crystal crosswalk maps to Route 30.
    assert trainer_slugs("crystal")[1449] == "johto-route-30"
    assert load_crosswalk("crystal").resolve(4).slugs == ["johto-route-30"]


def test_crystal_places_floors_and_gyms():
    """Places the crosswalk can't resolve to one route (towers, caves, gyms
    inside a city) go through JOHTO_MAP_SLUGS, as in Gold/Silver."""
    table = trainer_slugs("crystal")
    assert table[1303] == "fuchsia-gym"          # Lass Alice, battled with loadtrainer
    assert table[1193] == "mt-mortar"            # Blackbelt Kiyo
    assert table[1020] == "violet-gym"           # Bird Keeper Abe, not Violet City
    places = set(table.values())
    assert {"sprout-tower", "union-cave", "goldenrod-radio-tower", "rocket-hideout", "ss-aqua"} <= places
    assert 1455 not in table                     # Joey's phone rematch


@pytest.mark.parametrize("group", ["diamond-pearl", "black-white", "black-2-white-2"])
def test_no_table_where_none_is_verified(group):
    assert trainer_routes(group) is None


@pytest.mark.parametrize("group", GROUPS + SLUG_GROUPS)
def test_tables_record_their_source(group):
    data = json.loads((TRAINER_ROUTES_DIR / f"{group}.json").read_text(encoding="utf-8"))
    assert data["source"].startswith("pret/") and len(data["pret_sha"]) == 40
    assert data["unknown_constants"] == []
    assert len(data["slugs" if group in SLUG_GROUPS else "trainers"]) > 200
    if group in SLUG_GROUPS:
        assert data["unmapped_maps"] == []
