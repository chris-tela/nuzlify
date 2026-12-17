"""Possible routes for Pokémon from saves with no catch location.

A Pokémon could have come from a route if any member of its evolution family
appears there. Routes the save shows the player has reached come first; a
Pokémon with exactly one reached option, after the one-catch-per-route rule
has removed routes other Pokémon must have used, is pre-filled.
"""
from __future__ import annotations

from api.candidate_routes import candidate_routes, family_routes, no_match_routes, species_id, suggest_picks

CATERPIE, METAPOD, BUTTERFREE, PIDGEY, PIDGEOTTO, ONIX = 10, 11, 12, 16, 17, 95
ORDER = ["route-1", "forest", "route-2", "cave", "route-3", "route-4"]
SPECIES = {
    "route-1": ["pidgey", "rattata"],
    "forest": ["caterpie", "metapod", "pidgey"],
    "route-2": ["pidgey"],
    "cave": ["onix"],
    "cave-b1f": ["geodude"],
    "route-3": ["pidgeotto"],
    "route-4": ["mr-mime", "nidoran-f"],
}
TOP = {"cave-b1f": "cave"}
FAM = family_routes(SPECIES, lambda r: TOP.get(r, r))


def test_species_names_from_route_data():
    assert species_id("pidgey") == PIDGEY
    assert species_id("mr-mime") == 122 and species_id("nidoran-f") == 29 and species_id("farfetchd") == 83
    assert species_id("not-a-pokemon") is None


def test_family_routes_fold_evolutions_and_sub_areas():
    assert FAM[CATERPIE] == {"forest"}
    assert FAM[PIDGEY] == {"route-1", "forest", "route-2", "route-3"}  # Pidgeotto on route-3 counts
    assert FAM[74] == {"cave"}  # Geodude on cave-b1f counts at its place


def test_an_evolved_pokemon_matches_its_base_form_route():
    got = candidate_routes([("k", BUTTERFREE)], reached=ORDER[:3], ordered=ORDER, fam=FAM)
    assert got == {"k": ["forest"]}


def test_only_reached_routes_when_any_match():
    got = candidate_routes([("k", PIDGEY)], reached=["route-1", "forest"], ordered=ORDER, fam=FAM)
    assert got == {"k": ["route-1", "forest"]}


def test_falls_back_to_every_route_in_story_order_when_none_reached():
    got = candidate_routes([("k", PIDGEOTTO)], reached=["route-1"], ordered=ORDER, fam=FAM)
    assert got == {"k": ["route-1"]}
    got = candidate_routes([("k", ONIX)], reached=["route-1"], ordered=ORDER, fam=FAM)
    assert got == {"k": ["cave"]}


def test_no_route_for_a_species_nowhere_in_the_game():
    assert candidate_routes([("k", 151)], reached=ORDER, ordered=ORDER, fam=FAM) == {"k": []}


def test_single_option_is_picked():
    assert suggest_picks({"a": ["forest"], "b": ["route-1", "forest"]}, reached=set(ORDER)) == {
        "a": "forest", "b": "route-1"}


def test_one_catch_per_route_chains():
    cands = {"a": ["cave"], "b": ["cave", "route-2"], "c": ["route-2", "route-3"]}
    assert suggest_picks(cands, reached=set(ORDER)) == {"a": "cave", "b": "route-2", "c": "route-3"}


def test_still_ambiguous_is_left_for_the_user():
    assert suggest_picks({"a": ["route-1", "route-2"], "b": ["route-1", "route-2"]}, reached=set(ORDER)) == {
        "a": None, "b": None}


def test_two_pokemon_with_the_same_only_route_both_keep_it_unpicked_after_the_first():
    # Duplicate clauses and casual saves break one-per-route: never pick a route twice.
    assert suggest_picks({"a": ["forest"], "b": ["forest"]}, reached=set(ORDER)) == {"a": "forest", "b": None}


def test_unreached_options_are_never_picked():
    assert suggest_picks({"a": ["cave"]}, reached={"route-1"}) == {"a": None}


def test_routes_no_owned_pokemon_could_come_from():
    owned = [BUTTERFREE, PIDGEY]
    assert no_match_routes(["route-1", "forest", "cave", "route-4"], FAM, owned) == {"cave", "route-4"}
