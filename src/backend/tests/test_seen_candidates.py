"""Routes passed with nothing in the save to show for it (D2 spec 2026-11-12)."""
from __future__ import annotations

import pytest

from api.seen_candidates import route_timeline

ORDER = ["a", "b", "c", "b", "d", "e"]
ALL = set(ORDER)


def _attention(order, parents, reached, with_encounters=None):
    """Attention slugs when everything in ``reached`` is already in progress."""
    encounters = ALL if with_encounters is None else with_encounters
    rows = route_timeline(order, parents, {}, set(), reached, encounters)
    return [r["slug"] for r in rows if r["status"] == "attention"]


def test_lists_unreached_before_furthest():
    assert _attention(ORDER, {}, {"a", "d"}) == ["b", "c"]


def test_revisit_counts_once():
    assert _attention(ORDER, {}, {"e"}) == ["a", "b", "c", "d"]


def test_sub_area_counts_at_parent():
    assert _attention(ORDER, {"d-1f": "d"}, {"d-1f"}) == ["a", "b", "c"]


def test_nothing_reached_hides_section():
    assert route_timeline(ORDER, {}, {}, set(), set(), ALL) == []
    assert route_timeline(ORDER, {}, {}, set(), {"not-in-order"}, ALL) == []


def test_places_without_encounters_are_not_offered():
    """Gyms, museums and such are in the route order but have nothing to see."""
    order = ["route-1", "town-gym", "cave", "route-2", "route-3"]
    got = _attention(order, {"cave-1f": "cave"}, {"route-3"}, {"route-1", "cave-1f", "route-2", "route-3"})
    assert got == ["route-1", "cave", "route-2"]


EMERALD_ORDER = ["hoenn-route-101", "hoenn-route-103", "hoenn-route-102"]


class _Version:
    version_id = 1
    version_name = "emerald"
    locations_ordered = EMERALD_ORDER


class _Db:
    """parse-save only reads the version's route order and its routes."""

    def query(self, model):
        self.model = model
        return self

    def filter(self, *_):
        return self

    def first(self):
        from backend.db import models

        return _Version() if self.model is models.Version else None

    def all(self):
        from backend.db import models

        if self.model is models.Version:
            return [_Version()]
        return [_Route(name) for name in EMERALD_ORDER]


class _Route:
    derives_from = None

    def __init__(self, name):
        self.name = name


@pytest.mark.savegen
@pytest.mark.fixtures
def test_parse_save_lists_seen_candidates(tmp_path, fixture_save):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from backend.api.dependencies import get_current_user, get_db
    from backend.api.routers import save_import
    from tests.test_route_progress_inference import _emerald

    app = FastAPI()
    app.include_router(save_import.router, prefix="/api/game-files")
    app.dependency_overrides[get_current_user] = lambda: object()
    app.dependency_overrides[get_db] = lambda: _Db()
    path = _emerald(tmp_path, fixture_save, [318])  # one Route 102 trainer beaten
    resp = TestClient(app).post("/api/game-files/parse-save", files={"file": ("e.sav", path.read_bytes())})
    assert resp.status_code == 200, resp.text
    body = resp.json()
    caught = {p["caught_on"] for p in body["pokemon"]}
    assert body["seen_candidates"] == [s for s in EMERALD_ORDER[:2] if s not in caught]
    timeline = {e["slug"]: e["status"] for e in body["route_timeline"]}
    assert timeline["hoenn-route-102"] == ("caught" if "hoenn-route-102" in caught else "trainers")
    assert [e["slug"] for e in body["route_timeline"] if e["status"] == "attention"] == body["seen_candidates"]


def test_route_timeline_marks_each_route_up_to_furthest():
    order = ["a", "gym", "b", "c", "x", "d", "e"]
    got = route_timeline(order, {"c-1f": "c"}, caught={"a": ["k1"], "c-1f": ["k2"]},
                         trainers={"d"}, done={"b"}, with_encounters={"a", "b", "c-1f", "x", "d", "e"})
    assert got == [
        {"slug": "a", "status": "caught", "keys": ["k1"]},
        {"slug": "b", "status": "done", "keys": []},
        {"slug": "c", "status": "caught", "keys": ["k2"]},
        {"slug": "x", "status": "attention", "keys": []},
        {"slug": "d", "status": "attention", "keys": []},
    ]


def test_route_timeline_shows_a_catch_at_a_place_without_wild_pokemon():
    got = route_timeline(["gym", "a"], {}, caught={"gym": ["k1"]}, trainers=set(), done=set(),
                         with_encounters={"a"})
    assert got == [{"slug": "gym", "status": "caught", "keys": ["k1"]}]


def test_untracked_places_are_reported_apart_from_unmapped():
    from api.save_routes import RouteSummary
    from pokesave.origin import OriginKind

    s = RouteSummary()
    s.add(OriginKind.WILD, {"kind": "unmapped"}, 7)
    s.add(OriginKind.WILD, {"kind": "unmapped"}, 99)
    s.split_untracked({7: "Nacrene City"})
    assert s.as_dict()["unmapped_ids"] == [99]
    assert s.as_dict()["untracked_ids"] == [7]



def test_trainer_routes_are_offered_as_seen():
    """Beaten trainers only show how far the player got. Beating a route's
    trainers (all or some) doesn't mean its encounter was used, so it is
    offered as Seen; a place with trainers but no wild Pokémon is left out."""
    order = ["route-1", "route-2", "town", "route-3"]
    rows = route_timeline(order, {}, {}, {"route-1", "route-2", "town"}, set(),
                          {"route-1", "route-2", "route-3"})
    assert [(r["slug"], r["status"]) for r in rows] == [("route-1", "attention"), ("route-2", "attention")]


def test_trainer_route_already_in_progress_is_done():
    rows = route_timeline(["route-1", "route-2"], {}, {}, {"route-1", "route-2"}, {"route-1"},
                          {"route-1", "route-2"})
    assert [r["status"] for r in rows] == ["done", "attention"]
