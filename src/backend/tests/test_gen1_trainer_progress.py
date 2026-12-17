"""Gen 1 routes reached, from beaten trainers and badges.

Gen 1 saves store no catch location, so the import screen's timeline
rests on trainer flags and badges. Flag numbers come from replaying pret
pokered/pokeyellow constants/event_constants.asm; each scripts/<Map>.asm
"trainer EVENT_BEAT_..." line ties a flag to a map. The replay was checked
against real saves: on every unedited Gen 1 fixture the EVENT_BEAT_<leader>
flags match the save's badges.
"""
from __future__ import annotations

import json
from pathlib import Path

import pytest

import utils
from api.route_progress_inference import InferredRoute, infer_routes
from api.trainer_routes import TRAINER_ROUTES_DIR, trainer_routes, trainer_slugs
from pokesave.progress import defeated_trainer_ids
from tests import app_parse, savegen
from tests.savegen import MonSpec
from tests.test_save_apply_routes import local_db  # noqa: F401  (fixture)

KANTO = utils.get_region_locations_ordered("RED_BLUE_LOCATIONS_ORDERED", "kanto")
YELLOW = utils.get_region_locations_ordered("YELLOW_LOCATIONS_ORDERED", "kanto")

# pokered: EVENT_BEAT_ROUTE_3_TRAINER_0 replays to 994 (scripts/Route3.asm
# battles it); EVENT_BEAT_PEWTER_GYM_TRAINER_0 to 114 (scripts/PewterGym.asm).
ROUTE_3_TRAINER_0 = 994
PEWTER_GYM_TRAINER_0 = 114


def test_red_blue_route_3_and_pewter_gym_trainers():
    table = trainer_slugs("red-blue")
    assert table[ROUTE_3_TRAINER_0] == "kanto-route-3"
    assert table[PEWTER_GYM_TRAINER_0] == "pewter-gym"
    assert sum(1 for s in table.values() if s == "kanto-route-3") == 8


def test_yellow_has_its_own_table():
    # pokeyellow has five Viridian Forest trainers (flags 1378-1382); pokered three.
    assert [t for t, s in trainer_slugs("yellow").items() if s == "viridian-forest"] == list(range(1378, 1383))
    assert [t for t, s in trainer_slugs("red-blue").items() if s == "viridian-forest"] == [1378, 1379, 1380]


@pytest.mark.parametrize("group,order", [("red-blue", KANTO), ("yellow", YELLOW)])
def test_every_slug_is_an_app_route(group, order):
    # Floors and rooms (the Fighting Dojo too) fold onto their place in the order.
    assert set(trainer_slugs(group).values()) <= set(order)


def test_static_pokemon_are_not_trainers():
    # pokered event_constants.asm: EVENT_BEAT_ZAPDOS, _ARTICUNO, _MOLTRES, _MEWTWO
    # and the Power Plant Voltorb flags go through the trainer macro too.
    data = json.loads((TRAINER_ROUTES_DIR / "red-blue.json").read_text(encoding="utf-8"))
    power_plant = [t for t, s in data["slugs"].items() if s == "power-plant"]
    assert power_plant == []


def test_gen1_tables_are_not_crosswalk_tables():
    assert trainer_routes("red-blue") is None and trainer_routes("yellow") is None
    assert trainer_slugs("emerald") is None


def _red(tmp_path, flags, badges=0):
    sav = savegen.blank("RD")
    sav.add_party(MonSpec(species=16, level=5))
    sav.add_box(MonSpec(species=19, level=3), 0, 0)
    for f in flags:
        sav.set_flag(f)
    sav.set_badges(badges)
    sav.export(tmp_path / "r.sav")
    return app_parse.parse(tmp_path / "r.sav")


@pytest.mark.savegen
def test_red_route_3_trainer_reaches_route_3(tmp_path):
    save = _red(tmp_path, [ROUTE_3_TRAINER_0])
    assert ROUTE_3_TRAINER_0 in defeated_trainer_ids(save)
    assert infer_routes(save, "red-blue", None) == [InferredRoute("kanto-route-3", 1, 8, False)]


@pytest.mark.savegen
def test_red_no_trainers_no_routes(tmp_path):
    assert infer_routes(_red(tmp_path, []), "red-blue", None) == []


class _Version:
    version_id = 1
    version_name = "red"
    locations_ordered = KANTO


class _Gym:
    gym_number = 1
    location = "Pewter City"
    badge_name = "Boulder Badge"
    trainer_name = "Brock"


# Route rows as in the app: gyms and towns without wild Pokémon have none.
_ROUTES = [s for s in KANTO if not s.endswith("-gym") and s not in {"pewter-city", "lavender-town"}]


class _Db:
    """parse-save reads the version's order, its routes and the Gym rows."""

    def query(self, model):
        self.model = model
        return self

    def filter(self, *_):
        return self

    def first(self):
        from backend.db import models

        return {models.Version: _Version(), models.Gym: _Gym()}.get(self.model)

    def all(self):
        from backend.db import models

        if self.model is models.Version:
            return [_Version()]
        return [type("R", (), {"name": n, "derives_from": None, "data": []})() for n in _ROUTES]


@pytest.mark.savegen
def test_parse_save_builds_a_gen1_timeline_from_trainers_and_badges(tmp_path):
    """Brock's badge plus one Route 3 trainer: the timeline runs to Route 3,
    the gym is marked, and the routes before Pewter with no trainers are asked."""
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from backend.api.dependencies import get_current_user, get_db
    from backend.api.routers import save_import

    _red(tmp_path, [ROUTE_3_TRAINER_0], badges=0b1)
    app = FastAPI()
    app.include_router(save_import.router, prefix="/api/game-files")
    app.dependency_overrides[get_current_user] = lambda: object()
    app.dependency_overrides[get_db] = lambda: _Db()
    resp = TestClient(app).post("/api/game-files/parse-save",
                                files={"file": ("r.sav", (tmp_path / "r.sav").read_bytes())})
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["inferred_routes"] == [{"slug": "kanto-route-3", "defeated": 1, "total": 8, "cleared": False, "partial": False}]
    assert [(e["slug"], e["status"]) for e in body["route_timeline"]] == [
        ("pallet-town", "attention"), ("kanto-route-1", "attention"), ("viridian-city", "attention"),
        ("kanto-route-2", "attention"), ("viridian-forest", "attention"),
        ("pewter-gym", "gym"), ("kanto-route-3", "attention")]
    assert body["seen_candidates"] == ["pallet-town", "kanto-route-1", "viridian-city",
                                       "kanto-route-2", "viridian-forest", "kanto-route-3"]


_SNAPS = json.loads((Path(__file__).parent / "data" / "route_names_red-blue.json").read_text(encoding="utf-8"))


class _SnapDb(_Db):
    """Red's and Blue's real route rows (tests/data snapshot), as route.data
    entries. Filters are ignored, so a query gets both versions' rows."""

    def all(self):
        from backend.db import models

        if self.model is models.Version:
            return [_Version(), type("V", (), {"version_id": 2, "version_name": "blue", "locations_ordered": KANTO})()]
        rows = []
        for snap in _SNAPS.values():
            for name, r in snap["routes"].items():
                methods = [{"method": m} for m in r["methods"]]
                data = [[{"name": sp}, None, None, None, None, methods] for sp in r["species"]]
                rows.append(type("R", (), {"name": name, "derives_from": r["derives_from"] or None, "data": data})())
        return rows


@pytest.mark.savegen
def test_parse_save_offers_possible_routes_for_gen1_catches(tmp_path):
    """Brock beaten and one Route 3 trainer. Butterfree can only be from
    Viridian Forest; Pidgey fits several routes; a traded Abra gets nothing;
    routes no owned Pokémon lives on are marked no_match."""
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from backend.api.dependencies import get_current_user, get_db
    from backend.api.routers import save_import

    sav = savegen.blank("RD")
    sav.add_party(MonSpec(species=12, level=12))                     # Butterfree
    sav.add_party(MonSpec(species=16, level=9), slot=1)              # Pidgey
    sav.add_box(MonSpec(species=63, level=8, ot_is_player=False), 0, 0)  # traded Abra
    sav.add_box(MonSpec(species=38, level=18), 0, 1)                 # Ninetales (Blue only)
    sav.set_flag(ROUTE_3_TRAINER_0)
    sav.set_badges(0b1)
    sav.export(tmp_path / "r.sav")

    app = FastAPI()
    app.include_router(save_import.router, prefix="/api/game-files")
    app.dependency_overrides[get_current_user] = lambda: object()
    app.dependency_overrides[get_db] = lambda: _SnapDb()
    resp = TestClient(app).post("/api/game-files/parse-save",
                                files={"file": ("r.sav", (tmp_path / "r.sav").read_bytes())})
    assert resp.status_code == 200, resp.text
    body = resp.json()
    by_name = {p["name"]: p for p in body["pokemon"]}
    butterfree, pidgey, abra = by_name["butterfree"], by_name["pidgey"], by_name["abra"]

    # Caterpie is in Viridian Forest in both versions and on Route 2 in Blue.
    assert butterfree["route_suggestion"] == {
        "kind": "candidates", "slugs": ["kanto-route-2", "viridian-forest"], "chosen": None, "gift_label": None}
    # Pidgey: Route 1, Route 2 (its south half folds onto it), Route 3.
    assert pidgey["route_suggestion"]["slugs"] == ["kanto-route-1", "kanto-route-2", "kanto-route-3"]
    assert pidgey["route_suggestion"]["chosen"] is None
    assert abra["ot_is_player"] is False and abra["route_suggestion"] is None
    # A Red/Blue save could be either version, so Blue's Vulpix routes count.
    assert by_name["ninetales"]["route_suggestion"]["slugs"][:2] == ["kanto-route-8", "kanto-route-7"]
    assert all(p["caught_on"] is None for p in body["pokemon"])  # picks apply on confirm only

    rows = {e["slug"]: e for e in body["route_timeline"]}
    assert rows["pallet-town"]["no_match"] and rows["viridian-city"]["no_match"]
    assert not rows["kanto-route-1"]["no_match"] and not rows["kanto-route-2"]["no_match"]
    assert not rows["viridian-forest"].get("no_match")


@pytest.mark.savegen
def test_picked_gen1_routes_are_saved_on_import(tmp_path, local_db):
    """Confirming a Gen 1 import with a route picked for Butterfree and Pidgey left
    as "Not sure": Butterfree's route is its caught_on and in progress; Pidgey has none.
    Runs on the local DB inside a transaction that is rolled back."""
    from backend.api.routers.save_import import create_from_save
    from backend.api.save_import import parse_save_file
    from backend.api.schemas import CreateFromSaveRequest, ParsedSavePreview
    from backend.db import models
    from tests.test_save_apply_routes import _d2_user

    sav = savegen.blank("RD")
    sav.add_party(MonSpec(species=12, level=12))
    sav.add_box(MonSpec(species=16, level=9), 0, 0)
    preview = ParsedSavePreview(**parse_save_file(sav.export(tmp_path / "r.sav")))
    keys = {p.name: p.save_key for p in preview.pokemon}

    gf = create_from_save(CreateFromSaveRequest(parsed_preview=preview, game_name="red",
                                                confirmed_routes={keys["butterfree"]: "viridian-forest"}),
                          user=_d2_user(local_db), db=local_db)
    rows = {r.name: r for r in local_db.query(models.OwnedPokemon).filter(
        models.OwnedPokemon.game_file_id == gf.id).all()}
    assert rows["butterfree"].caught_on == "viridian-forest"
    assert rows["pidgey"].caught_on is None
    assert "viridian-forest" in gf.route_progress
