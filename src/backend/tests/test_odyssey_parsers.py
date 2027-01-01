"""Tests for the Pokémon Odyssey parsers and the battle rules they write.

The parsers live under src/data/rom_hacks/pokemon_odyssey/parsers and are plain
scripts, so they are put on sys.path here. They read hand-written sheets laid
out like the developer's; TestFullData needs the private output.
"""
from __future__ import annotations

import json
import sys
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace

import pytest

_HACK_DIR = Path(__file__).resolve().parents[2] / "data" / "rom_hacks" / "pokemon_odyssey"
_PARSERS = _HACK_DIR / "parsers"
sys.path[:] = [str(_PARSERS)] + [p for p in sys.path if p != str(_PARSERS)]
for _f in _PARSERS.glob("*.py"):
    sys.modules.pop(_f.stem, None)

import odyssey_common as oc  # noqa: E402
import parse_battle as pb  # noqa: E402
import parse_locations as pl  # noqa: E402
import parse_species as ps  # noqa: E402
import parse_trainers as pt  # noqa: E402

import populate_romhack  # noqa: E402
import romhack_battle  # noqa: E402
import team_synergy  # noqa: E402


class Sheet:
    """The part of an openpyxl worksheet the parsers use, from {(row, col): value}."""

    def __init__(self, cells: dict[tuple[int, int], object]):
        self.cells = cells
        self.max_row = max(r for r, _ in cells)
        self.max_column = max(c for _, c in cells)

    def cell(self, r: int, c: int):
        return SimpleNamespace(value=self.cells.get((r, c)))


def column(first_row: int, col: int, values: list) -> dict[tuple[int, int], object]:
    return {(first_row + i, col): v for i, v in enumerate(values) if v is not None}


class TestNames:
    @pytest.mark.parametrize("raw,slug", [
        ("Rattata ⭐", "rattata"),
        ("Farfetch'd (Galar)⭐", "farfetchd-galar"),
        ("Muk", "muk-alola"),
        ("SandyShock", "sandy-shocks"),
        ("Blaziken (B.B.)", "blaziken-battle-bond"),
        ("Kecleon (B.B)", "kecleon-battle-bond"),
        ("Flutter Mane", "flutter-mane"),
    ])
    def test_slug(self, raw, slug):
        assert oc.slug_for(raw) == slug

    def test_a_star_in_brackets_is_not_a_variant(self):
        assert oc.is_variant("Rattata ⭐")
        assert not oc.is_variant("Oddish (⭐)")  # only its evolution is one

    def test_levels(self):
        assert oc.parse_levels(datetime(2026, 4, 2)) == (2, 4)  # "2-4" that Sheets made a date
        assert oc.parse_levels("30-32") == (30, 32)
        assert oc.parse_levels(5) == (5, 5)
        assert oc.parse_levels("???") is None


class TestEvs:
    @pytest.mark.parametrize("text,evs", [
        ("252 Atk/252 Speed", {"at": 252, "sp": 252}),
        ("252Sp. Atk, 126 Def", {"sa": 252, "df": 126}),
        ("252 Atk Sp./252 Sp.Def", {"sa": 252, "sd": 252}),
        ("24 EVS in all stats", dict.fromkeys(("hp", "at", "df", "sa", "sd", "sp"), 24)),
        ("/", None),
    ])
    def test_spellings(self, text, evs):
        assert pt.parse_evs(text) == evs

    def test_an_unknown_stat_stops_the_parser(self):
        with pytest.raises(ValueError):
            pt.parse_evs("252 Luck")


def _boss_sheet() -> Sheet:
    def member(col: int, name: str, level: int, item: str, moves: list[str]) -> dict:
        labels = column(3, col, [name, None, "Level:", "Type:", "Nature:", "Item:", "EVS", "252 HP/252 Def",
                                 "ABILITY", "Lightningrod", "MOVES", *moves])
        values = column(5, col + 1, [level, "Fire/Fight", "Bold", item])
        return labels | values

    return Sheet({(1, 1): "KARIN (CAPTAIN) - FIRST STRATUM"}
                 | member(1, "Muk", 18, "/", ["Extremespeed", "/", "Tackle", "/"])
                 | member(3, "Lileep", 17, "Nevermeltice", ["Acid", "Wrap", "/", "/"]))


class TestTrainers:
    def test_reads_a_fight_by_its_labels(self):
        [(title, team)] = pt.parse_fights(_boss_sheet())
        assert title == "KARIN (CAPTAIN) - FIRST STRATUM"
        assert [p["lookup_name"] for p in team] == ["muk-alola", "lileep"]
        muk, lileep = team
        assert muk["level"] == 18 and muk["nature"] == "Bold" and muk["item"] is None
        assert muk["types"] == ["fire", "fighting"]
        assert muk["ability"] == "Lightning Rod"
        assert muk["moves"] == ["Extreme Speed", "Tackle"]
        assert muk["evs"] == {"hp": 252, "df": 252} and set(muk["ivs"].values()) == {31}
        assert lileep["item"] == "Never-Melt Ice"

    def test_captains_and_sidequests(self):
        team = [{}, {}]
        karin = pt.trainer("KARIN (CAPTAIN) - FIRST STRATUM", team, trainer_class="Boss")
        assert (karin["id"], karin["trainer_name"], karin["trainer_class"]) == (
            "ODYSSEY_KARIN_FIRST_STRATUM", "Captain Karin", "Captain")
        assert karin["location_key"] == "first stratum" and karin["is_double_battle"]
        zinnia = pt.trainer("ZINNIA - MOUNT CHIMNEY (SIDEQUEST)", team, trainer_class="Boss")
        assert zinnia["optional"] and zinnia["location"] == "Mount Chimney"

    def test_each_fight_is_tagged_with_its_kind(self):
        def kind(title, **kw):
            return pt.importance(pt.trainer(title, [{}, {}], **kw), {"ODYSSEY_KARIN_FIRST_STRATUM"})
        assert kind("KARIN (CAPTAIN) - FIRST STRATUM", trainer_class="Boss") == "stratum_boss"
        assert kind("ZINNIA - MOUNT CHIMNEY (SIDEQUEST)", trainer_class="Boss") == "sidequest"
        assert kind("KOZUKI - THIRD STRATUM", trainer_class="Boss") == "story_boss"
        assert kind("KARIN - LIXIN'S CAFÉ (TALREGA)", trainer_class="Boss", postgame=True) == "post_game"
        assert kind("NARMER - WATERFALL WOOD", trainer_class="Lord of the Sea", optional=True) == "lord_of_the_sea"

    def test_a_repeated_fight_gets_its_own_id(self):
        fights = [{"id": "A"}, {"id": "B"}, {"id": "A"}]
        pt.number_repeats(fights)
        assert [f["id"] for f in fights] == ["A", "B", "A_2"]


def test_dex_block_and_stat_table():
    names = column(1, 1, ["CLAYDOL ⭐", "Type:", "Ability:"]) | column(2, 2, ["Steel", "Lightningrod/Keen Eyes"])
    stats = {(1, 10): "CLAYDOL", (2, 10): "HP"} | {(3, 10 + i): v for i, v in enumerate([60, 70, 105, 71, 120, 75, 501])}
    [row] = ps.parse_dex(Sheet(names | stats))
    assert row["slug"] == "claydol" and row["is_variant"]
    assert row["types"] == ["steel"] and row["abilities"] == ["lightning-rod", "keen-eye"]
    assert (row["base_hp"], row["base_special_attack"], row["base_speed"]) == (60, 71, 75)


def test_wild_battle_bond_pokemon_are_the_species_itself():
    assert pl.wild_slug("Blaziken (B.B)") == "blaziken"
    assert pl.area_key("FIFTH STRATUM - B1F") == "fifth stratum b1f"


def test_ability_rules_come_from_their_text():
    assert pb.ability_card("PRISM LENS", "Boosts Psychic-type moves by 50%.")["boost"] == {
        "types": ["psychic"], "multiplier": 1.5}


# ---------- battle.json, which is public ----------

RULES = romhack_battle.battle_rules("odyssey")


def test_type_chart():
    chart = RULES["type_chart"]
    assert "fairy" not in chart and len(chart) == 18
    # The teambuilding guide's example: Steel/Aether resists these ten types and ignores Poison.
    # (It leaves out Aether itself, which it lists as resisted two paragraphs earlier.)
    against = {t: chart[t].get("steel", 1) * chart[t].get("aether", 1) for t in chart}
    assert {t for t, x in against.items() if 0 < x < 1} == {
        "normal", "flying", "rock", "bug", "steel", "water", "grass", "psychic", "ice", "dragon",
        "aether"}
    assert against["poison"] == 0


def test_team_synergy_uses_the_hacks_chart():
    types = romhack_battle.types_for("odyssey", [])
    weak = {w["type"]: w["multiplier"] for w in team_synergy.summarize_team_coverage(
        [{"name": "Ralts", "types": ["aether"]}], 9, types)["defense"]["weaknesses"]}
    assert weak == {"poison": 2, "dark": 2}
    official = [object()]
    assert romhack_battle.types_for("run-and-bun", official) is official
    assert romhack_battle.types_for(None, official) is official


# ---------- species only the hack has ----------

STATS = {"base_hp": 65, "base_attack": 100, "base_defense": 60,
         "base_special_attack": 100, "base_special_defense": 85, "base_speed": 115}


def test_overlay_only_species_gets_stats_but_no_dex_number():
    row = {"slug": "gorochu", "types": ["electric", "fighting"], **STATS}
    mon = populate_romhack._overlay_only_species(row, {})
    assert mon.poke_id is None and mon.base_speed == 115
    base = SimpleNamespace(poke_id=352)
    assert populate_romhack._overlay_only_species({"slug": "x", "base_slug": "kecleon"}, {"kecleon": base}) is base
    assert populate_romhack._overlay_only_species({"slug": "prop"}, {}) is None


# Odyssey is not released yet, so nuzlify-data does not hold its data.
@pytest.mark.skipif(not (_HACK_DIR / "trainers" / "trainers.json").exists(), reason="Odyssey's private data is not in this checkout")
class TestFullData:
    @pytest.fixture(scope="class")
    def data(self):
        def load(rel):
            return json.loads((_HACK_DIR / rel).read_text(encoding="utf-8"))
        return SimpleNamespace(
            trainers=load("trainers/trainers.json")["trainers"], gyms=load("trainers/gyms.json")["gyms"],
            species={p["slug"]: p for p in load("species/complete_overlay.json")["pokemon"]},
            encounters=load("locations/location_encounters.json"), meta=load("meta.json"))

    def test_counts(self, data):
        assert len(data.trainers) == 50 and len(data.gyms) == 8 and len(data.species) == 415

    def test_teams_agree_with_the_pokedex(self, data):
        for t in data.trainers:
            for p in t["pokemon"]:
                assert sorted(p["types"]) == sorted(data.species[p["lookup_name"]]["types"]), (t["id"], p["name"])

    def test_level_caps_match_their_fights(self, data):
        by_order = {t["battle_order"]: t for t in data.trainers}
        for cap in data.meta["level_caps"]:
            fight = by_order[cap["battle_order"]]
            assert (fight["trainer_name"], fight["location"]) == (cap["trainer_name"], cap["location"])
            assert max(p["level"] for p in fight["pokemon"]) == cap["cap"]
