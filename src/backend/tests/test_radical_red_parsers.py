"""Tests for the Pokémon Radical Red parsers and the species data they write.

The parsers live under src/data/rom_hacks/pokemon_radical_red/parsers and are plain
scripts, so they are put on sys.path here. They get a small hand-written dex;
TestFullData needs the private output.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

_HACK_DIR = Path(__file__).resolve().parents[2] / "data" / "rom_hacks" / "pokemon_radical_red"
_PARSERS = _HACK_DIR / "parsers"
sys.path[:] = [str(_PARSERS)] + [p for p in sys.path if p != str(_PARSERS)]
for _f in _PARSERS.glob("*.py"):
    sys.modules.pop(_f.stem, None)

import rr_common as rr  # noqa: E402
import parse_trainers as pt  # noqa: E402

import romhack_species  # noqa: E402

DEX = {
    "species": {
        "1": {"name": "Starly", "levelupMoves": [[33, 1], [45, 1], [98, 5], [17, 9], [283, 17], [18, 21]]},
    },
    "trainers": {"1": {"name": "Leader Misty"}},
}


@pytest.fixture
def small_dex(monkeypatch):
    monkeypatch.setattr(pt, "dex", lambda: DEX)
    pt.proper_names.cache_clear()
    yield
    pt.proper_names.cache_clear()


class TestParseJs:
    def test_reads_an_object_without_running_it(self):
        assert rr.parse_js("{a:1,'b':[true,null,-2.5],\"c\":{d:'it\\'s'}}") == {
            "a": 1, "b": [True, None, -2.5], "c": {"d": "it's"}}

    def test_unicode_escapes(self):
        assert rr.parse_js(r'{"n":"Flab\u00e9b\u00e9"}') == {"n": "Flabébé"}


class TestLevels:
    @pytest.mark.parametrize("code,level", [(103, 36), (102, 35), (101, 34), (104, 33), (12, 12)])
    def test_relative_to_the_cap(self, code, level):
        assert rr.level_for(code, 36) == level

    def test_normal_is_two_lower_but_fixed_levels_stay(self):
        assert rr.level_for(103, 70, rr.NORMAL_OFFSET) == 68
        assert rr.level_for(12, 70, rr.NORMAL_OFFSET) == 12


class TestDefaultMoves:
    def test_last_four_for_the_level(self, small_dex):
        assert pt.default_moves(DEX["species"]["1"], 9) == [33, 45, 98, 17]

    def test_end_of_learnset_means_no_set_of_its_own(self, small_dex):
        moves, default = pt.known_moves({"species": 1, "moves": [98, 17, 283, 18]}, 9)
        assert (moves, default) == ([33, 45, 98, 17], True)

    def test_a_real_set_is_kept(self, small_dex):
        assert pt.known_moves({"species": 1, "moves": [33, 18, 0, 0]}, 9) == ([33, 18], False)


class TestEffects:
    def test_ordinary_case_with_names(self, small_dex):
        assert pt.sentence("PERMANENT RAIN + STARLY IS PRE-BURNED") == "Permanent rain + Starly is pre-burned"

    def test_words_that_are_also_trainers(self, small_dex):
        assert pt.sentence("PERMANENT MISTY TERRAIN") == "Permanent misty terrain"

    def test_no_effect(self, small_dex):
        assert pt.sentence("") is None


class TestOverlayEvolutions:
    OWN = [{"evolves_to": {"species": "staravia", "evolution_details": [{"min_level": 10, "trigger": {"name": "level-up"}}]}}]
    OFFICIAL = [{"evolves_to": {"species": "staravia", "evolution_details": [{"min_level": 14, "trigger": {"name": "level-up"}}]}}]

    def _resolve(self, monkeypatch, row):
        monkeypatch.setattr(romhack_species, "overlay_row", lambda *_a, **_k: row)
        mon = SimpleNamespace(name="starly", poke_id=396, evolution_data=self.OFFICIAL)
        return romhack_species.resolve_evolutions(mon, "radical-red", None)

    def test_the_hack_replaces_the_official_level(self, monkeypatch):
        assert self._resolve(monkeypatch, {"evolution_data": self.OWN}) == self.OWN

    def test_an_empty_list_means_it_no_longer_evolves(self, monkeypatch):
        assert self._resolve(monkeypatch, {"evolution_data": []}) == []

    @pytest.mark.parametrize("row", [None, {"types": ["normal"]}])
    def test_official_otherwise_and_never_the_shared_row(self, monkeypatch, row):
        result = self._resolve(monkeypatch, row)
        assert result == self.OFFICIAL and result is not self.OFFICIAL


def test_meta_covers_both_modes():
    meta = json.loads((_HACK_DIR / "meta.json").read_text(encoding="utf-8"))
    assert meta["difficulties"] == ["Normal", "Hardcore"]
    grouped = [s for group in meta["starter_groups"].values() for s in group]
    assert sorted(grouped) == sorted(meta["starters"]) and len(grouped) == 27
    for mode in meta["difficulties"]:
        caps = [c.get("cap_by_difficulty", {}).get(mode, c["cap"]) for c in meta["level_caps"]]
        assert caps == sorted(caps)


class TestFullData:
    @pytest.fixture(scope="class")
    def trainers(self):
        return json.loads((_HACK_DIR / "trainers" / "trainers.json").read_text(encoding="utf-8"))["trainers"]

    def test_every_fight_has_a_team_in_both_modes(self, trainers):
        modes: dict[int, set] = {}
        for t in trainers:
            assert 1 <= len(t["pokemon"]) <= 6
            modes.setdefault(t["battle_order"], set()).add(t["difficulty"])
        assert {frozenset(m) for m in modes.values()} <= {frozenset({None}), frozenset({"Normal", "Hardcore"})}

    def test_every_cap_points_at_its_boss(self, trainers):
        meta = json.loads((_HACK_DIR / "meta.json").read_text(encoding="utf-8"))
        there = {(t["battle_order"], t["trainer_name"]) for t in trainers}
        assert [c["boss"] for c in meta["level_caps"] if (c["battle_order"], c["trainer_name"]) not in there] == []

    def test_no_boss_is_above_its_cap(self, trainers):
        meta = json.loads((_HACK_DIR / "meta.json").read_text(encoding="utf-8"))
        for cap in meta["level_caps"]:
            for t in trainers:
                if t["battle_order"] == cap["battle_order"]:
                    allowed = cap.get("cap_by_difficulty", {}).get(t["difficulty"], cap["cap"])
                    assert max(p["level"] for p in t["pokemon"]) <= allowed, t["id"]

    def test_only_scaled_pokemon_have_an_offset(self, trainers):
        surge = next(t for t in trainers if t["trainer_name"] == "Leader Lt. Surge" and t["battle_order"] == 103)
        assert all("level_offset" not in p for p in surge["pokemon"])
        offsets = {t["difficulty"]: set() for t in trainers}
        for t in trainers:
            offsets[t["difficulty"]] |= {p["level_offset"] for p in t["pokemon"] if "level_offset" in p}
        assert offsets["Hardcore"] == {0, -1, -2, -3}
        assert offsets["Normal"] == {0, -1, -2, -3, -4, -5}

    def test_the_normal_league_is_a_flat_85(self, trainers):
        league = [t for t in trainers if t["location"] == "Pokemon League" and t["difficulty"] == "Normal"]
        assert league and all("level_offset" not in p for t in league for p in t["pokemon"])

    def test_starter_filters_are_the_groups_in_meta(self, trainers):
        meta = json.loads((_HACK_DIR / "meta.json").read_text(encoding="utf-8"))
        assert {t["starter_filter"] for t in trainers} - {None} == set(meta["starter_groups"])

    def test_every_blue_fight_says_which_starter_it_is_for(self, trainers):
        blue = [t for t in trainers if t["trainer_name"] in ("Rival Blue", "Champion Blue")]
        assert blue and all(t["starter_filter"] for t in blue)
        # The sheets' "IF RIVAL HAS CHARMANDER" team.
        groudon = next(t for t in blue if any(p["name"].startswith("Groudon") for p in t["pokemon"]))
        assert groudon["starter_filter"] == "a Grass starter"
