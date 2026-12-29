"""Species lookups answer with the open run's own types, abilities and stats."""
from types import SimpleNamespace

import pytest

from backend.api.routers import pokemon as router

RALTS = SimpleNamespace(
    poke_id=280, name="ralts", types=["psychic", "fairy"], abilities=["synchronize", "trace"], weight=66,
    past_types={"generation": 5, "past_types": ["psychic"]}, past_base_stats=None, evolution_data=None, created_at=None,
    base_hp=28, base_attack=25, base_defense=25, base_special_attack=45, base_special_defense=35, base_speed=40,
)
OVERLAY = {
    "types": ["aether", "psychic"], "abilities": ["magic-guard"], "base_hp": 30, "base_attack": 25,
    "base_defense": 35, "base_special_attack": 45, "base_special_defense": 35, "base_speed": 40,
}


@pytest.fixture
def overlay(monkeypatch):
    for name in ("resolve_hack_types", "resolve_abilities", "overlay_base_stats"):
        monkeypatch.setitem(getattr(router, name).__globals__, "overlay_row",
                            lambda game, *_a, **_k: OVERLAY if game == "odyssey" else None)
    monkeypatch.setattr(router, "_mechanics_generation", lambda game_file, db: 9 if game_file.game_name == "odyssey" else 4)


def _run(game):
    return SimpleNamespace(id=1, game_name=game, romhack_variant=None)


def test_hack_run_gets_the_hacks_species(overlay):
    info = router._info_payload(RALTS, _run("odyssey"), object())
    assert info["types"] == ["aether", "psychic"]
    assert info["abilities"] == ["magic-guard"]
    assert (info["base_hp"], info["base_defense"]) == (30, 35)
    assert info["past_types"] is None  # or the app would put the official types back


def test_types_are_already_the_runs_generation(overlay):
    info = router._info_payload(RALTS, _run("platinum"), object())
    assert info["types"] == ["psychic"]
    assert info["past_types"] is None


def test_without_a_run_it_is_the_official_species():
    info = router._info_payload(RALTS)
    assert info["types"] == ["psychic", "fairy"]
    assert info["past_types"] == RALTS.past_types
    assert info["base_hp"] == 28


class _NoQueries:
    def query(self, *_a, **_k):
        raise AssertionError("a lookup by game must not query the database")


def test_lookup_by_game_needs_no_query(monkeypatch):
    known = SimpleNamespace(version_by_name=lambda name: object() if name == "odyssey" else None)
    monkeypatch.setattr(router, "reference_data", lambda db: known)
    context = router._species_context(_NoQueries(), "odyssey", None, None)
    assert (context.game_name, context.romhack_variant) == ("odyssey", None)
    assert router._species_context(_NoQueries(), "not-a-game", None, None) is None
    assert router._species_context(_NoQueries(), None, None, None) is None
