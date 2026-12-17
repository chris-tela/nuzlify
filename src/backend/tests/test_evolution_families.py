"""Tests for the evolution-family (dupes clause) builder."""
from types import SimpleNamespace
from api.pokemon_lookup import build_evolution_families


def _mon(name, evolves_to=None):
    evo = [{"evolves_to": {"species": s}} for s in (evolves_to or [])]
    return SimpleNamespace(name=name, evolution_data=evo)


PIDGEY_LINE = [
    _mon("pidgey", ["pidgeotto"]),
    _mon("pidgeotto", ["pidgeot"]),
    _mon("pidgeot"),
]

EEVEE_FAMILY = [
    _mon("eevee", ["vaporeon", "jolteon", "flareon"]),
    _mon("vaporeon"),
    _mon("jolteon"),
    _mon("flareon"),
]


class TestBuildEvolutionFamilies:
    def test_empty_owned_returns_empty(self):
        assert build_evolution_families(PIDGEY_LINE, []) == []

    def test_from_base_returns_whole_line(self):
        assert build_evolution_families(PIDGEY_LINE, ["pidgey"]) == [
            "pidgeot", "pidgeotto", "pidgey"
        ]

    def test_from_middle_returns_whole_line_both_directions(self):
        # Catching Pidgeotto must grey Pidgey (pre-evo) and Pidgeot (evo).
        assert build_evolution_families(PIDGEY_LINE, ["pidgeotto"]) == [
            "pidgeot", "pidgeotto", "pidgey"
        ]

    def test_from_final_returns_whole_line(self):
        assert build_evolution_families(PIDGEY_LINE, ["pidgeot"]) == [
            "pidgeot", "pidgeotto", "pidgey"
        ]

    def test_branching_family_from_one_branch_returns_all(self):
        assert build_evolution_families(EEVEE_FAMILY, ["vaporeon"]) == [
            "eevee", "flareon", "jolteon", "vaporeon"
        ]

    def test_input_case_is_normalized(self):
        assert build_evolution_families(PIDGEY_LINE, ["PIDGEY"]) == [
            "pidgeot", "pidgeotto", "pidgey"
        ]

    def test_owned_absent_from_graph_returns_singleton(self):
        assert build_evolution_families(PIDGEY_LINE, ["missingno"]) == ["missingno"]

    def test_none_evolution_data_is_isolated(self):
        mons = [_mon("ditto"), SimpleNamespace(name="unown", evolution_data=None)]
        assert build_evolution_families(mons, ["unown"]) == ["unown"]

    def test_multiple_owned_unions_families(self):
        mons = PIDGEY_LINE + EEVEE_FAMILY
        assert build_evolution_families(mons, ["pidgey", "flareon"]) == [
            "eevee", "flareon", "jolteon", "pidgeot", "pidgeotto", "pidgey", "vaporeon"
        ]


def test_family_map_gives_each_owned_pokemon_its_own_family():
    from api.pokemon_lookup import evolution_family_map

    got = evolution_family_map(PIDGEY_LINE + EEVEE_FAMILY, ["Pidgeot", "jolteon", "missingno"])
    assert got == {
        "pidgeot": ["pidgeot", "pidgeotto", "pidgey"],
        "jolteon": ["eevee", "flareon", "jolteon", "vaporeon"],
        "missingno": ["missingno"],
    }
