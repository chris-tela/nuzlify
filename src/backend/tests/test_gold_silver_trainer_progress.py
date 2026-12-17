"""Gold/Silver routes reached, from beaten trainers and badges.

Gold/Silver saves store no catch location, so the import screen's
timeline rests on trainer flags and badges, as in Gen 1. Flag numbers come
from replaying pret pokegold constants/event_flags.asm; each maps/<Map>.asm
"trainer ..., EVENT_BEAT_X" line ties a flag to a map, and the map's landmark
goes through Crystal's crosswalk (or GS_MAP_SLUGS) to an app route.

PKHeX names 151 Gold/Silver flags (flags_gs_en). The replay agrees with all
151, on both sides of the trainer block; one of them is a trainer
(1193, Blackbelt Kiyo).
"""
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

import pytest

import utils
from api.save_import import parse_save_file
from api.trainer_routes import trainer_slugs
from tests import savegen
from tests.savegen import MonSpec

GOLD_SILVER = utils.get_region_locations_ordered("GOLD_SILVER_LOCATIONS_ORDERED", "johto")

# pokegold constants/event_flags.asm, replayed.
YOUNGSTER_JOEY = 1449          # maps/Route30.asm
YOUNGSTER_JOEY_REMATCH_2 = 1455
BIRD_KEEPER_ABE = 1020         # maps/VioletGym.asm
LASS_ALICE = 1303              # maps/FuchsiaGym.asm, battled with loadtrainer
BLACKBELT_KIYO = 1193          # maps/MountMortarB1F.asm, loadtrainer BLACKBELT_T
SAGE_LI = 1049                 # maps/SproutTower3F.asm, loadtrainer
FALKNER = 1213


def test_trainers_land_on_their_routes():
    table = trainer_slugs("gold-silver")
    assert table[YOUNGSTER_JOEY] == "johto-route-30"
    assert table[BIRD_KEEPER_ABE] == "violet-gym"
    assert table[LASS_ALICE] == "fuchsia-gym"
    assert table[BLACKBELT_KIYO] == "mt-mortar"
    assert table[SAGE_LI] == "sprout-tower"
    counts = Counter(table.values())
    # Route 30: Joey, Mikey, Don. Violet Gym: Abe, Rod.
    assert counts["johto-route-30"] == 3 and counts["violet-gym"] == 2


def test_rematches_and_leaders_are_not_trainers():
    """A phone rematch (JOEY2) isn't another trainer on the route, and gym
    leaders come from the badges, not this table."""
    table = trainer_slugs("gold-silver")
    assert YOUNGSTER_JOEY_REMATCH_2 not in table
    assert FALKNER not in table


def test_every_slug_is_an_app_route():
    assert set(trainer_slugs("gold-silver").values()) <= set(GOLD_SILVER)


@pytest.mark.savegen
def test_pkhex_names_kiyo_at_the_same_flag():
    """PKHeX's only Gold/Silver trainer label is the anchor for the numbering."""
    import System

    savegen.load_pkhex()
    asm = next(a for a in System.AppDomain.CurrentDomain.GetAssemblies() if a.GetName().Name == "PKHeX.Core")
    name = next(n for n in asm.GetManifestResourceNames() if n.endswith("flags_gs_en.txt"))
    labels = dict(line.split("\t")[0::2] for line in
                  System.IO.StreamReader(asm.GetManifestResourceStream(name)).ReadToEnd().splitlines()
                  if line.count("\t") == 2)
    assert "Kiyo" in labels[f"{BLACKBELT_KIYO:04d}"]


@pytest.mark.savegen
@pytest.mark.parametrize("mask,johto,kanto", [(0b1, 1, 0), (0b1111111, 7, 0), (0xFFFF, 8, 8)])
def test_gold_silver_badges_match_pkhex(tmp_path, mask, johto, kanto):
    """G/S keeps its badges one byte before Crystal (0x23E4)."""
    sav = savegen.blank("GD")
    sav.add_party(MonSpec(species=152, level=5))
    sav.add_box(MonSpec(species=16, level=3), 0, 0)
    sav.set_badges(mask)
    sav.export(tmp_path / "g.sav")
    badges = parse_save_file((tmp_path / "g.sav").read_bytes())["badges"]
    assert len(badges) == johto + kanto
    assert ("Zephyr" in badges) == (johto > 0) and ("Boulder" in badges) == (kanto > 0)


_SNAPS = json.loads((Path(__file__).parent / "data" / "route_names_gold-silver.json").read_text(encoding="utf-8"))


class _Version:
    def __init__(self, vid: int, name: str):
        self.version_id, self.version_name = vid, name
        self.locations_ordered = _SNAPS[name]["ordered"]


class _Gym:
    gym_number = 1
    location = "Violet City"
    badge_name = "Zephyr Badge"
    trainer_name = "Falkner"


class _SnapDb:
    """Gold's and Silver's real route rows (tests/data snapshot). Filters are
    ignored, so a query gets both versions' rows."""

    def query(self, model):
        self.model = model
        return self

    def filter(self, *_):
        return self

    def first(self):
        from backend.db import models

        return {models.Version: _Version(1, "gold"), models.Gym: _Gym()}.get(self.model)

    def all(self):
        from backend.db import models

        if self.model is models.Version:
            return [_Version(1, "gold"), _Version(2, "silver")]
        rows = []
        for snap in _SNAPS.values():
            for name, r in snap["routes"].items():
                methods = [{"method": m} for m in r["methods"]]
                data = [[{"name": sp}, None, None, None, None, methods] for sp in r["species"]]
                rows.append(type("R", (), {"name": name, "derives_from": r["derives_from"] or None,
                                           "data": data})())
        return rows


@pytest.mark.savegen
def test_parse_save_gives_gold_silver_a_timeline_and_route_choices(tmp_path):
    """Falkner's badge plus Youngster Joey: the timeline reaches Route 30 and the
    Violet Gym, and each catch gets the routes its family lives on, in either
    version (Mankey is Gold-only, Vulpix Silver-only)."""
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from backend.api.dependencies import get_current_user, get_db
    from backend.api.routers import save_import

    # met_level=0: Gold/Silver writes no caught data (savegen's default is
    # Crystal-style data, which makes the catch look like it has a location).
    sav = savegen.blank("GD")
    sav.add_party(MonSpec(species=155, level=12, met_level=0))       # Cyndaquil, the starter
    sav.add_party(MonSpec(species=56, level=10, met_level=0), slot=1)  # Mankey
    sav.add_box(MonSpec(species=37, level=10, met_level=0), 0, 0)    # Vulpix
    sav.set_flag(YOUNGSTER_JOEY)
    sav.set_badges(0b1)
    sav.export(tmp_path / "g.sav")

    app = FastAPI()
    app.include_router(save_import.router, prefix="/api/game-files")
    app.dependency_overrides[get_current_user] = lambda: object()
    app.dependency_overrides[get_db] = lambda: _SnapDb()
    resp = TestClient(app).post("/api/game-files/parse-save",
                                files={"file": ("g.sav", (tmp_path / "g.sav").read_bytes())})
    assert resp.status_code == 200, resp.text
    body = resp.json()

    assert body["badges"] == ["Zephyr"]
    assert {"slug": "johto-route-30", "defeated": 1, "total": 3, "cleared": False, "partial": False} in body["inferred_routes"]
    rows = {e["slug"]: e["status"] for e in body["route_timeline"]}
    assert rows["johto-route-30"] == "attention" and rows["violet-gym"] == "gym"

    by_name = {p["name"]: p for p in body["pokemon"]}
    assert by_name["mankey"]["route_suggestion"]["kind"] == "candidates"
    assert "johto-route-42" in by_name["mankey"]["route_suggestion"]["slugs"]       # Gold
    assert "johto-route-36" in by_name["vulpix"]["route_suggestion"]["slugs"]       # Silver
    assert by_name["cyndaquil"]["route_suggestion"]["kind"] == "candidates"
