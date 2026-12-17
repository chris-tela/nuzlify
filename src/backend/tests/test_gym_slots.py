"""Beaten gyms on the route timeline and in route progress."""
from __future__ import annotations

from api.gym_slots import gym_slot
from api.seen_candidates import route_timeline

EMERALD = ["hoenn-route-101", "rustboro-city", "rustboro-gym", "hoenn-route-104", "mossdeep-city", "sootopolis-city"]


def test_gym_location_maps_to_its_gym_slot():
    assert gym_slot("Rustboro City", EMERALD) == "rustboro-gym"


def test_missing_gym_slot_falls_back_to_the_town():
    assert gym_slot("Mossdeep City", EMERALD) == "mossdeep-city"


def test_hgss_blaine_is_the_cinnabar_gym_slot():
    assert gym_slot("Seafoam Islands", ["cinnabar-island", "cinnabar-gym", "seafoam-islands"]) == "cinnabar-gym"


def test_unknown_gym_location_is_skipped():
    assert gym_slot("Nowhere Town", EMERALD) is None


def test_beaten_gym_shows_on_the_timeline_and_counts_as_reached():
    rows = route_timeline(EMERALD, {}, caught={"hoenn-route-101": ["k1"]}, trainers=set(), done=set(),
                          with_encounters={"hoenn-route-101", "rustboro-city", "hoenn-route-104"},
                          gyms={"rustboro-gym": "Stone Badge from Roxanne"})
    assert rows == [
        {"slug": "hoenn-route-101", "status": "caught", "keys": ["k1"]},
        {"slug": "rustboro-city", "status": "attention", "keys": []},
        {"slug": "rustboro-gym", "status": "gym", "keys": [], "label": "Stone Badge from Roxanne"},
    ]
