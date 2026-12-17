"""Routes reached, worked out from defeated trainers."""
from __future__ import annotations

import pytest

from api.route_crosswalk import load_crosswalk
from api.route_progress_inference import InferredRoute, _aggregate, infer_routes, order_inferred
from api.save_import import parse_save_file
from tests import app_parse, savegen
from tests.savegen import MonSpec

# pokeemerald Route102/scripts.inc: CALVIN_1, ALLEN, TIANA, RICK (opponents.h).
ROUTE_102_TRAINERS = [318, 333, 603, 615]
EMERALD_BASE = 0x500


def _emerald(tmp_path, fixture_save, trainers):
    sav = savegen.from_template(fixture_save("gen3_emerald_save.sav"))
    for n in range(2400 - EMERALD_BASE):  # start from a clean slate of trainer flags
        if sav.get_flag(EMERALD_BASE + n):
            sav.set_flag(EMERALD_BASE + n, False)
    for t in trainers:
        sav.set_flag(EMERALD_BASE + t)
    path = tmp_path / "e.sav"
    sav.export(path)
    return path


@pytest.mark.savegen
@pytest.mark.fixtures
def test_all_route_102_trainers_beaten_is_cleared(tmp_path, fixture_save):
    path = _emerald(tmp_path, fixture_save, ROUTE_102_TRAINERS)
    routes = infer_routes(app_parse.parse(path), "emerald", load_crosswalk("emerald"))
    assert routes == [InferredRoute("hoenn-route-102", 4, 4, True)]


@pytest.mark.savegen
@pytest.mark.fixtures
def test_one_trainer_beaten_is_reached_not_cleared(tmp_path, fixture_save):
    path = _emerald(tmp_path, fixture_save, [318])
    routes = infer_routes(app_parse.parse(path), "emerald", load_crosswalk("emerald"))
    assert routes == [InferredRoute("hoenn-route-102", 1, 4, False)]


@pytest.mark.savegen
@pytest.mark.fixtures
def test_preview_lists_inferred_routes_not_already_done(tmp_path, fixture_save):
    path = _emerald(tmp_path, fixture_save, [318])
    data = path.read_bytes()
    assert parse_save_file(data)["inferred_routes"] == [
        {"slug": "hoenn-route-102", "defeated": 1, "total": 4, "cleared": False, "partial": False}]
    assert parse_save_file(data, ["hoenn-route-102"])["inferred_routes"] == []


@pytest.mark.savegen
def test_b2_infers_nothing(tmp_path):
    sav = savegen.blank("B2")
    sav.add_party(MonSpec(species=495, level=5))
    sav.export(tmp_path / "b2.sav")
    assert infer_routes(app_parse.parse(tmp_path / "b2.sav"), "black-2-white-2",
                        load_crosswalk("black-2-white-2")) == []


def test_one_to_many_locations_are_skipped():
    """A trainer in a multi-area dungeon gives no single route to mark."""
    cw = load_crosswalk("emerald")
    one_to_many = next(int(k) for k, e in cw.locations.items() if e["kind"] == "one_to_many")
    assert _aggregate({1: one_to_many, 2: 16}, {1, 2}, cw) == [InferredRoute("hoenn-route-101", 1, 1, True)]


def test_order_inferred_follows_story_order():
    routes = [InferredRoute("b", 1, 1, True), InferredRoute("sub", 1, 2, False), InferredRoute("a", 1, 3, False)]
    ordered = order_inferred(routes, ["a", "parent", "b"], {"sub": "parent"})
    assert [r.slug for r in ordered] == ["a", "sub", "b"]


def test_confirmed_inferred_routes_limited_to_real_routes():
    from backend.api.routers.save_import import _known_routes

    assert _known_routes(["hoenn-route-102", "not-a-route"], {"hoenn-route-102"}) == ["hoenn-route-102"]


def test_preview_schema_accepts_inferred_routes():
    from backend.api.schemas import ParsedSavePreview, SaveImportChoices

    preview = ParsedSavePreview(generation=3, game="Emerald", compatible_versions=["emerald"], trainer_name="A",
                                pokemon=[], inferred_routes=[{"slug": "hoenn-route-102", "defeated": 1,
                                                              "total": 4, "cleared": False, "partial": False}])
    assert preview.inferred_routes[0].total == 4
    assert SaveImportChoices(confirmed_inferred=["hoenn-route-102"]).confirmed_inferred == ["hoenn-route-102"]


def test_version_specific_grunts_count_once():
    """pokeruby: the hideout grunt is trainer 2 in Sapphire and 567 in Ruby."""
    from api.trainer_routes import same_trainer_groups

    same = same_trainer_groups("ruby-sapphire")
    assert same[2] == same[567]
    cw = load_crosswalk("emerald")  # any crosswalk where 16 is a single route
    routes = _aggregate({2: 16, 567: 16, 9: 16}, {567, 9}, cw, same)
    assert routes == [InferredRoute("hoenn-route-101", 2, 2, True)]


@pytest.mark.savegen
def test_crystal_joey_flag_marks_route_30(tmp_path):
    """Crystal trainers are keyed by their own event flag (Joey = 1449)."""
    sav = savegen.blank("C")
    sav.add_party(MonSpec(species=155, level=5))
    sav.add_box(MonSpec(species=16, level=3), 0, 0)
    sav.set_flag(1449)
    sav.export(tmp_path / "c.sav")
    routes = infer_routes(app_parse.parse(tmp_path / "c.sav"), "crystal", load_crosswalk("crystal"))
    assert [r.slug for r in routes] == ["johto-route-30"]
    assert routes[0].defeated == 1 and not routes[0].cleared


def test_story_locations_without_their_own_route_row_reach_progress():
    """SS Anne has no wild encounters and Lost Tower only has floor rows
    (lost-tower-1f...), so neither has a route row of its own. Both are in
    the story order the preview's timeline shows, so a trainer route or a
    Seen mark there must reach route progress, not be dropped."""
    from types import SimpleNamespace

    from backend.api.routers.save_import import _progress_names, _progress_slugs

    ordered = ["pallet-town", "ss-anne", "lost-tower"]
    names = _progress_names(ordered, {"pallet-town", "lost-tower-1f"})
    preview = SimpleNamespace(inferred_routes=[SimpleNamespace(slug="ss-anne")])
    choices = SimpleNamespace(confirmed_inferred=None, seen_routes=["lost-tower", "made-up-place"])
    assert _progress_slugs([], preview, choices, names) == ["ss-anne", "lost-tower"]



def test_trainer_route_offered_as_seen_follows_the_seen_tick():
    """A trainer route the timeline offered as Seen reaches progress only
    through seen_routes, so unticking it keeps it out. A trainer place the
    timeline doesn't offer (no wild Pokémon) is still added."""
    from types import SimpleNamespace

    from backend.api.routers.save_import import _progress_slugs

    preview = SimpleNamespace(
        inferred_routes=[SimpleNamespace(slug="route-1"), SimpleNamespace(slug="town")],
        route_timeline=[SimpleNamespace(slug="route-1", status="attention")])
    names = {"route-1", "town"}
    unticked = SimpleNamespace(confirmed_inferred=None, seen_routes=[])
    assert _progress_slugs([], preview, unticked, names) == ["town"]
    ticked = SimpleNamespace(confirmed_inferred=None, seen_routes=["route-1"])
    assert sorted(_progress_slugs([], preview, ticked, names)) == ["route-1", "town"]
