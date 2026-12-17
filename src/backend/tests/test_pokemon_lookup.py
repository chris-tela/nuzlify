"""Tests for forms-based Pokemon lookup helpers."""
from types import SimpleNamespace
from unittest.mock import MagicMock
from api.pokemon_lookup import _disambiguate, _extract_form_suffix, search_pokemon_by_forms


def _make_pokemon(poke_id, name, forms=None):
    return SimpleNamespace(poke_id=poke_id, name=name, forms=forms)


class TestDisambiguate:
    def test_empty_list_returns_none(self):
        assert _disambiguate([], "vulpix") is None

    def test_single_result_returned_directly(self):
        p = _make_pokemon(37, "vulpix", ["vulpix"])
        assert _disambiguate([p], "vulpix") is p

    def test_multiple_results_prefers_forms0_match(self):
        regular = _make_pokemon(37, "vulpix", ["vulpix"])
        alolan = _make_pokemon(10103, "vulpix-alola", ["vulpix-alola", "vulpix"])
        assert _disambiguate([alolan, regular], "vulpix") is regular

    def test_multiple_results_forms0_match_first_entry(self):
        regular = _make_pokemon(37, "vulpix", ["vulpix"])
        alolan = _make_pokemon(10103, "vulpix-alola", ["vulpix-alola", "vulpix"])
        assert _disambiguate([regular, alolan], "vulpix") is regular

    def test_no_forms0_match_returns_first(self):
        a = _make_pokemon(1, "a", ["a-x", "z"])
        b = _make_pokemon(2, "b", ["b-y", "z"])
        assert _disambiguate([a, b], "z") is a

    def test_none_forms_treated_as_empty(self):
        p = _make_pokemon(1, "a", None)
        assert _disambiguate([p], "a") is p

    def test_exact_forms0_match_with_many_candidates(self):
        base = _make_pokemon(6, "charizard", ["charizard"])
        mega_x = _make_pokemon(10034, "charizard-mega-x", ["charizard-mega-x", "charizard"])
        mega_y = _make_pokemon(10035, "charizard-mega-y", ["charizard-mega-y", "charizard"])
        assert _disambiguate([mega_x, mega_y, base], "charizard") is base


class TestExtractFormSuffix:
    def test_alolan_form(self):
        p = SimpleNamespace(name="vulpix-alola")
        assert _extract_form_suffix(p) == "-alola"

    def test_galarian_form(self):
        p = SimpleNamespace(name="ponyta-galar")
        assert _extract_form_suffix(p) == "-galar"

    def test_mega_form(self):
        p = SimpleNamespace(name="charizard-mega")
        assert _extract_form_suffix(p) == "-mega"

    def test_mega_x_form(self):
        p = SimpleNamespace(name="charizard-mega-x")
        assert _extract_form_suffix(p) == "-mega-x"

    def test_mega_y_form(self):
        p = SimpleNamespace(name="charizard-mega-y")
        assert _extract_form_suffix(p) == "-mega-y"

    def test_hisuian_form(self):
        p = SimpleNamespace(name="growlithe-hisui")
        assert _extract_form_suffix(p) == "-hisui"

    def test_paldean_form(self):
        p = SimpleNamespace(name="wooper-paldea")
        assert _extract_form_suffix(p) == "-paldea"

    def test_regular_form_returns_none(self):
        p = SimpleNamespace(name="vulpix")
        assert _extract_form_suffix(p) is None

    def test_none_name_returns_none(self):
        p = SimpleNamespace(name=None)
        assert _extract_form_suffix(p) is None

    def test_empty_name_returns_none(self):
        p = SimpleNamespace(name="")
        assert _extract_form_suffix(p) is None


class TestSearchPokemonByForms:
    def test_empty_query_returns_empty(self):
        db = MagicMock()
        assert search_pokemon_by_forms(db, "") == []

    def test_whitespace_query_returns_empty(self):
        db = MagicMock()
        assert search_pokemon_by_forms(db, "   ") == []
