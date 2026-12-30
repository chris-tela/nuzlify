"""What a player types about a Pokémon is saved, or refused with a reason."""
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.api.dependencies import get_current_user, get_db
from backend.api.routers import pokemon as router
from backend.calc import _calculate_gen12_stat, _calculate_stat
from backend.db import models

PIPLUP = SimpleNamespace(
    poke_id=393, name="piplup", types=["water"], past_types=None, evolution_data=None, past_base_stats=None,
    base_hp=53, base_attack=51, base_defense=53, base_special_attack=61, base_special_defense=56, base_speed=40,
)
BASES = {"hp": 53, "attack": 51, "defense": 53, "special_attack": 61, "special_defense": 56, "speed": 40}


class OnePokemon:
    """Enough of a database session for one Pokémon: the real tables need Postgres."""

    mon = None

    def query(self, *_):
        return self

    filter = filter_by = query

    def all(self):
        return []

    def first(self):
        return self.mon

    def add(self, mon):
        mon.id, self.mon = 1, mon

    def flush(self, *_):
        pass

    refresh = commit = flush


@pytest.fixture
def game(monkeypatch):
    """A run with no Pokémon in it. `game.generation` sets the rules."""
    db = OnePokemon()
    run = models.GameFiles(id=1, user_id=1, trainer_name="Dawn", game_name="platinum")
    state = SimpleNamespace(generation=4, base=PIPLUP)
    monkeypatch.setattr(router, "verify_game_file", lambda *_: run)
    monkeypatch.setattr(router, "reference_data", lambda _db: SimpleNamespace(
        pokemon_by_id=lambda _id: state.base,
        version_by_name=lambda _name: SimpleNamespace(generation_id=state.generation)))
    monkeypatch.setattr(router, "species_generation_for", lambda _name, _fallback: state.generation)
    monkeypatch.setattr(router, "_resolve_types_for_generation", lambda *_: ["water"])
    app = FastAPI()
    app.include_router(router.router)
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=1)
    state.client = TestClient(app)
    return state


def add(game, **details):
    body = {"poke_id": 393, "level": 50, "status": "Party", "caught_on": "starter", **details}
    response = game.client.post("/game-files/1/pokemon", json=body)
    assert response.status_code == 200, response.text
    return response.json()


def work_out(game, observed, ivs):
    mon = add(game)
    return game.client.post(f"/game-files/1/pokemon/{mon['id']}/calculate-evs", json={"observed_stats": observed, "ivs": ivs})


def test_a_new_pokemon_keeps_everything_that_was_typed(game):
    saved = add(game, nickname="Pip", nature="Modest", ability="torrent", gender="m", level=7)
    assert {key: saved[key] for key in ("nickname", "nature", "ability", "gender", "level")} == {
        "nickname": "Pip", "nature": "Modest", "ability": "torrent", "gender": "m", "level": 7}


@pytest.mark.parametrize("sent, stored", [("Male", "m"), ("female", "f"), ("f", "f"), ("", None), ("unknown", None), (None, None)])
def test_every_screens_spelling_of_gender_is_understood(game, sent, stored):
    assert add(game, gender=sent)["gender"] == stored


def test_gender_can_be_edited(game):
    mon = add(game)

    def edit(**change):
        response = game.client.put(f"/game-files/1/pokemon/{mon['id']}/update", json=change)
        assert response.status_code == 200, response.text
        return response.json()["gender"]

    assert edit(gender="f") == "f"
    assert edit(level=51) == "f"  # left out: unchanged
    assert edit(gender=None) is None


def test_evs_that_fit_are_worked_out(game):
    evs = {"hp": 4, "attack": 0, "defense": 0, "special_attack": 252, "special_defense": 0, "speed": 252}
    observed = {stat: _calculate_stat(base, 31, 50, is_hp=stat == "hp", ev=evs[stat]) for stat, base in BASES.items()}
    response = work_out(game, observed, dict.fromkeys(BASES, 31))
    assert response.status_code == 200
    got = response.json()["values"]
    assert {stat: _calculate_stat(base, 31, 50, is_hp=stat == "hp", ev=got[stat]) for stat, base in BASES.items()} == observed


def test_stats_no_evs_can_give_are_refused_by_name(game):
    observed = {stat: _calculate_stat(base, 31, 50, is_hp=stat == "hp") for stat, base in BASES.items()}
    response = work_out(game, {**observed, "attack": 999, "speed": 1}, dict.fromkeys(BASES, 31))
    assert response.status_code == 422
    assert "Attack, Speed" in response.json()["detail"]


def test_evs_that_add_up_to_too_much_are_refused(game):
    observed = {stat: _calculate_stat(base, 31, 50, is_hp=stat == "hp", ev=252) for stat, base in BASES.items()}
    response = work_out(game, observed, dict.fromkeys(BASES, 31))
    assert response.status_code == 422
    assert "510" in response.json()["detail"]


def test_an_iv_out_of_range_is_refused(game):
    response = work_out(game, {"attack": 71}, {"attack": 32})
    assert response.status_code == 422
    assert response.json()["detail"] == "Attack IV must be 0-31"


def test_one_hp_is_right_for_shedinja(game):
    game.base = SimpleNamespace(**{**vars(PIPLUP), "base_hp": 1})
    assert work_out(game, {"hp": 1}, {"hp": 31}).json()["values"] == {"hp": 0}


@pytest.mark.parametrize("generation", [1, 2])
def test_old_games_give_special_back(game, generation):
    game.generation = generation
    observed = _calculate_gen12_stat(61, 15, 50, 40000)
    response = work_out(game, {"special": observed}, {"special": 15})
    assert response.status_code == 200
    assert _calculate_gen12_stat(61, 15, 50, response.json()["values"]["special"]) == observed


@pytest.mark.parametrize("generation", [1, 2])
@pytest.mark.parametrize("observed", [1, 999])
def test_old_games_refuse_impossible_stats_too(game, generation, observed):
    game.generation = generation
    response = work_out(game, {"special": observed}, {"special": 15})
    assert response.status_code == 422
    assert "Special" in response.json()["detail"]


def test_full_stat_exp_gives_the_highest_stats_the_games_show():
    """A level 100 Mewtwo tops out at 415 HP and 406 Special."""
    assert _calculate_gen12_stat(106, 15, 100, 65535, is_hp=True) == 415
    assert _calculate_gen12_stat(154, 15, 100, 65535) == 406
