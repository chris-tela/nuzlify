"""Regression tests for save import counts and badges, using the fixture saves.

Counts are the PKHeX Web values from the import audit. Eggs are not treated
as missing Pokemon (Gen 2 party undercounts were not eggs).
"""
import pytest

from pokesave.parsers.gen1 import Gen1Parser
from pokesave.parsers.gen2 import Gen2Parser
from pokesave.parsers.gen3 import Gen3Parser
from pokesave.parsers.gen4 import Gen4Parser
from pokesave.parsers.gen5 import Gen5Parser

from tests.save_fixtures import SAVES_DIR as SAVES


def _boxed(save) -> int:
    return sum(len(v) for v in save.boxes.values())


def _parse(rel: str):
    data = (SAVES / rel).read_bytes()
    if rel.startswith("gen1/"):
        return Gen1Parser().parse(data)
    if rel.startswith("gen2/"):
        return Gen2Parser().parse(data)
    if rel.startswith("gen3/"):
        return Gen3Parser().parse(data)
    if rel.startswith("gen4/"):
        return Gen4Parser().parse(data)
    if rel.startswith("gen5/"):
        return Gen5Parser().parse(data)
    raise ValueError(rel)


@pytest.mark.fixtures
@pytest.mark.parametrize(
    "rel,party,boxed",
    [
        ("gen1/gen1_blue_save.sav", 6, 91),
        ("gen1/gen1_red_save.sav", 6, 111),
        ("gen1/gen1_yellow_save.sav", 6, 95),
        ("gen2/gen2_crystal_s.sav", 6, 204),
        ("gen2/gen2_crystal_save.sav", 5, 18),
        ("gen2/gen2_gold_save.sav", 6, 185),
        ("gen2/gen2_silver_tid-39093.sav", 5, 5),
        ("gen4/gen4_heartgold_heargold-regional-living.sav", 6, 288),
        ("gen4/gen4_soulsilver_save.sav", 6, 26),
        ("gen4/gen4_platinum_tid-30403-pl.sav", 4, 1),
    ],
)
def test_party_and_box_counts_match_pkhex(rel, party, boxed):
    save = _parse(rel)
    assert len(save.party) == party
    assert _boxed(save) == boxed


@pytest.mark.fixtures
def test_gen3_emerald_living_dex_has_eight_badges():
    save = _parse("gen3/gen3_emerald_full-living.sav")
    assert save.trainer.badges == [
        "Stone", "Knuckle", "Dynamo", "Heat",
        "Balance", "Feather", "Mind", "Rain",
    ]


@pytest.mark.fixtures
def test_gen3_firered_living_dex_has_eight_kanto_badges():
    save = _parse("gen3/gen3_firered_full-living.sav")
    assert save.trainer.badges == [
        "Boulder", "Cascade", "Thunder", "Rainbow",
        "Soul", "Marsh", "Volcano", "Earth",
    ]


@pytest.mark.fixtures
def test_gen5_bw_uses_official_insect_and_freeze_badge_names():
    save = _parse("gen5/gen5_black_regional-living.sav")
    assert "Insect" in save.trainer.badges
    assert "Freeze" in save.trainer.badges
    assert "Beetle" not in save.trainer.badges
    assert "Icicle" not in save.trainer.badges


@pytest.mark.fixtures
def test_gen5_b2w2_reads_eight_badges():
    save = _parse("gen5/gen5_black-2_save.sav")
    assert save.trainer.badges == [
        "Basic", "Toxic", "Insect", "Bolt",
        "Quake", "Jet", "Legend", "Wave",
    ]


@pytest.mark.fixtures
def test_gen4_empty_saves_do_not_invent_badges():
    pt = _parse("gen4/gen4_platinum_first-save.sav")
    ss = _parse("gen4/gen4_soulsilver_first-save.sav")
    assert pt.trainer.badges == []
    assert ss.trainer.badges == []


@pytest.mark.fixtures
def test_gen4_cyndaquil_get_has_no_kanto_badges():
    save = _parse("gen4/gen4_soulsilver_cyndaquil-get.sav")
    assert "Boulder" not in save.trainer.badges
    assert "Cascade" not in save.trainer.badges
