"""Location-ID crosswalk: format, loader and validator."""
import json

import pytest

from api.route_crosswalk import Crosswalk, Resolution, load_crosswalk, validate_crosswalk

ROUTES = {"emerald": ["littleroot-town", "hoenn-route-101", "oldale-town", "hoenn-route-103",
                      "hoenn-route-102", "granite-cave-1f", "granite-cave-b1f", "granite-cave-b2f"]}
ORDERED = {"emerald": ["littleroot-town", "hoenn-route-101", "oldale-town", "hoenn-route-103",
                       "hoenn-route-102", "granite-cave-1f", "granite-cave-b1f", "granite-cave-b2f",
                       "littleroot-town"]}


def _cw(locations=None, gifts=None, versions=("emerald",)):
    return Crosswalk.from_dict({
        "generation": 3,
        "versions": list(versions),
        "locations": locations or {},
        "gifts": gifts or [],
    })


def test_resolve_exact():
    cw = _cw({"16": {"kind": "exact", "slugs": ["hoenn-route-101"]}})
    assert cw.resolve(16) == Resolution(kind="exact", slugs=["hoenn-route-101"], location_id=16)


def test_resolve_missing_is_unmapped():
    assert _cw().resolve(99) == Resolution(kind="unmapped", slugs=[], location_id=99)


def test_many_to_one_resolves_like_exact():
    cw = _cw({"30": {"kind": "many_to_one", "slugs": ["granite-cave-1f"]},
              "31": {"kind": "many_to_one", "slugs": ["granite-cave-1f"]}})
    assert cw.resolve(31).slugs == ["granite-cave-1f"]


def test_validate_accepts_good_file():
    cw = _cw({"16": {"kind": "exact", "slugs": ["hoenn-route-101"]},
              "24": {"kind": "one_to_many", "slugs": ["granite-cave-1f", "granite-cave-b1f"]},
              "254": {"kind": "non_route"}})
    assert validate_crosswalk(cw, ORDERED, ROUTES) == []


def test_validate_rejects_unknown_slug():
    cw = _cw({"16": {"kind": "exact", "slugs": ["hoenn-route-999"]}})
    assert any("hoenn-route-999" in e for e in validate_crosswalk(cw, ORDERED, ROUTES))


def test_validate_rejects_exact_with_two_slugs():
    cw = _cw({"16": {"kind": "exact", "slugs": ["hoenn-route-101", "hoenn-route-103"]}})
    assert any("exactly one" in e for e in validate_crosswalk(cw, ORDERED, ROUTES))


def test_validate_rejects_one_to_many_with_one_slug():
    cw = _cw({"24": {"kind": "one_to_many", "slugs": ["granite-cave-1f"]}})
    assert any("at least two" in e for e in validate_crosswalk(cw, ORDERED, ROUTES))


def test_validate_one_to_many_must_follow_app_order():
    # User decision: choices are offered in the app's locations_ordered order.
    cw = _cw({"24": {"kind": "one_to_many", "slugs": ["granite-cave-b1f", "granite-cave-1f"]}})
    assert any("locations_ordered" in e for e in validate_crosswalk(cw, ORDERED, ROUTES))


def test_validate_non_route_has_no_slugs():
    cw = _cw({"254": {"kind": "non_route", "slugs": ["hoenn-route-101"]}})
    assert any("non_route" in e for e in validate_crosswalk(cw, ORDERED, ROUTES))


def test_validate_rejects_unknown_kind():
    cw = _cw({"16": {"kind": "maybe", "slugs": ["hoenn-route-101"]}})
    assert any("kind" in e for e in validate_crosswalk(cw, ORDERED, ROUTES))


def test_slug_must_exist_in_every_listed_version():
    routes = {"heartgold": ["johto-route-29"], "soulsilver": []}
    ordered = {"heartgold": ["johto-route-29"], "soulsilver": []}
    cw = _cw({"177": {"kind": "exact", "slugs": ["johto-route-29"]}}, versions=("heartgold", "soulsilver"))
    assert any("soulsilver" in e for e in validate_crosswalk(cw, ordered, routes))


def test_gift_label_and_slug():
    cw = _cw(gifts=[{"species": 252, "met_location": 16, "met_level": 5, "label": "Starter",
                     "slug": "hoenn-route-101"}])
    gift = cw.gift(252, 16, 5)
    assert (gift.label, gift.slug) == ("Starter", "hoenn-route-101")
    assert cw.gift(252, 16, 6) is None
    assert validate_crosswalk(cw, ORDERED, ROUTES) == []


def test_gift_slug_must_exist():
    cw = _cw(gifts=[{"species": 252, "met_location": 16, "met_level": 5, "label": "Starter",
                     "slug": "nowhere"}])
    assert any("nowhere" in e for e in validate_crosswalk(cw, ORDERED, ROUTES))


def test_load_crosswalk_reads_file(tmp_path):
    (tmp_path / "emerald.json").write_text(json.dumps({
        "generation": 3, "versions": ["emerald"],
        "locations": {"16": {"kind": "exact", "slugs": ["hoenn-route-101"]}}, "gifts": []}))
    cw = load_crosswalk("emerald", directory=tmp_path)
    assert cw.resolve(16).slugs == ["hoenn-route-101"]
    assert load_crosswalk("ruby-sapphire", directory=tmp_path) is None


def test_bad_location_key_rejected():
    with pytest.raises(ValueError):
        _cw({"route-1": {"kind": "exact", "slugs": ["hoenn-route-101"]}})


def _hgss(locations, gifts=None, version_only=None):
    return Crosswalk.from_dict({"generation": 4, "versions": ["heartgold", "soulsilver"],
                                "locations": locations, "gifts": gifts or [], "version_only": version_only or {}})


HGSS_ROUTES = {"heartgold": ["kyogre-room", "rayquaza-room"], "soulsilver": ["groudon-room", "rayquaza-room"]}


def test_version_only_slug_filtered_per_version():
    cw = _hgss({"232": {"kind": "one_to_many", "slugs": ["kyogre-room", "groudon-room", "rayquaza-room"]}},
               version_only={"kyogre-room": ["heartgold"], "groudon-room": ["soulsilver"]})
    assert cw.resolve(232, version="soulsilver").slugs == ["groudon-room", "rayquaza-room"]
    assert cw.resolve(232, version="heartgold").slugs == ["kyogre-room", "rayquaza-room"]
    assert validate_crosswalk(cw, HGSS_ROUTES, HGSS_ROUTES) == []


def test_version_only_leaving_one_slug_is_exact():
    cw = _hgss({"232": {"kind": "one_to_many", "slugs": ["kyogre-room", "groudon-room"]}},
               version_only={"kyogre-room": ["heartgold"], "groudon-room": ["soulsilver"]})
    assert cw.resolve(232, version="heartgold") == Resolution("exact", ["kyogre-room"], 232)


def test_version_only_slug_must_exist_in_its_versions():
    cw = _hgss({"232": {"kind": "exact", "slugs": ["kyogre-room"]}}, version_only={"kyogre-room": ["soulsilver"]})
    assert any("soulsilver" in e for e in validate_crosswalk(cw, HGSS_ROUTES, HGSS_ROUTES))


def test_gift_limited_to_versions():
    cw = _hgss({}, gifts=[{"species": 383, "met_location": 232, "met_level": 50, "label": "Static: groudon",
                           "slug": "groudon-room", "versions": ["soulsilver"]}])
    assert cw.gift(383, 232, 50, version="soulsilver").slug == "groudon-room"
    assert cw.gift(383, 232, 50, version="heartgold") is None
    assert validate_crosswalk(cw, HGSS_ROUTES, HGSS_ROUTES) == []


def test_no_app_route_is_recorded_and_unmapped():
    cw = Crosswalk.from_dict({"generation": 3, "versions": ["emerald"], "locations": {},
                              "no_app_route": {"49": "Route 134"}})
    assert cw.resolve(49).kind == "unmapped"
    assert cw.no_app_route == {49: "Route 134"}
