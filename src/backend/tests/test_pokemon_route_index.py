"""Tests for the Pokemon -> route index behind the Routes page Pokemon filter."""
from types import SimpleNamespace

from backend.api.routers.routes import build_pokemon_route_index


def _route(name, pokemon, derives_from=None):
    data = [[{"name": p}, {"min_level": 2}, {"max_level": 5}, {"game_name": "x"}, {"region_name": "kanto"}, []]
            for p in pokemon]
    return SimpleNamespace(name=name, derives_from=derives_from, data=data)


def test_maps_routes_to_their_pokemon():
    routes = [_route("kanto-route-1", ["pidgey", "rattata"]), _route("viridian-forest", ["pikachu", "caterpie"])]
    index = build_pokemon_route_index(routes, ["kanto-route-1", "viridian-forest"])
    assert index == {"kanto-route-1": ["pidgey", "rattata"], "viridian-forest": ["caterpie", "pikachu"]}


def test_derived_routes_fold_into_parent_location():
    routes = [
        _route("mt-moon", ["zubat"]),
        _route("mt-moon-b1f", ["paras", "zubat"], derives_from="mt-moon"),
    ]
    index = build_pokemon_route_index(routes, ["mt-moon"])
    assert index == {"mt-moon": ["paras", "zubat"]}


def test_derived_route_without_parent_row_still_indexed():
    routes = [_route("rock-tunnel-b1f", ["geodude"], derives_from="Rock-Tunnel")]
    assert build_pokemon_route_index(routes, ["Rock-Tunnel"]) == {"Rock-Tunnel": ["geodude"]}


def test_unlisted_and_empty_routes_are_skipped():
    routes = [_route("secret-area", ["mew"]), _route("pallet-town", [])]
    assert build_pokemon_route_index(routes, ["pallet-town"]) == {}


def test_tolerates_missing_or_malformed_data():
    route = SimpleNamespace(name="kanto-route-2", derives_from=None, data=None)
    bad = SimpleNamespace(name="kanto-route-3", derives_from="", data=[[], ["spearow"], [{"name": "Spearow"}]])
    index = build_pokemon_route_index([route, bad], ["kanto-route-2", "kanto-route-3"])
    assert index == {"kanto-route-3": ["spearow"]}
