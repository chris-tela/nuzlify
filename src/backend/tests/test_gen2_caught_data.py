"""Crystal caught data: bit layout and location names.

Layout per PKHeX PK2.cs (big-endian u16 at PK2 0x1D): time of day bits
15-14, met level bits 13-8, OT gender bit 7, location bits 6-0.
"""
import pytest

from pokesave.parsers.gen2 import _parse_caught_data
from tests import app_parse, savegen
from tests.savegen import MonSpec


def test_caught_word_layout():
    word = 0b01_000011_1_0000010
    caught = _parse_caught_data(word)
    assert caught["level_caught"] == 3
    assert caught["location_index"] == 2
    assert caught["ot_gender"] == "Female"
    assert caught["time_of_day"] == _parse_caught_data(0b01 << 14)["time_of_day"]


def _crystal_with(tmp_path, version, spec):
    sav = savegen.blank(version)
    sav.add_party(spec)
    sav.add_box(MonSpec(species=19, level=2), box=0, slot=0)
    sav.export(tmp_path / "c.sav")
    return app_parse.parse(tmp_path / "c.sav").party[0]


@pytest.mark.savegen
def test_crystal_route29_catch(tmp_path):
    p = _crystal_with(tmp_path, "C", MonSpec(species=161, level=3, met_location=2))
    assert p.met_location_id == 2
    assert p.met_location == "Route 29"
    assert p.met_level == 3


@pytest.mark.savegen
def test_crystal_gift_landmark(tmp_path):
    p = _crystal_with(tmp_path, "C", MonSpec(species=152, level=5, met_location=126))
    assert p.met_location_id == 126


@pytest.mark.savegen
def test_crystal_caught_data_read_in_gold_save(tmp_path):
    # A Crystal-caught Pokémon traded into Gold/Silver keeps its caught data.
    p = _crystal_with(tmp_path, "GD", MonSpec(species=161, level=3, met_location=2))
    assert p.met_location_id == 2 and p.met_level == 3


@pytest.mark.savegen
def test_gold_caught_pokemon_has_no_location(tmp_path):
    p = _crystal_with(tmp_path, "GD", MonSpec(species=161, level=3, met_location=0, met_level=0))
    assert p.met_location_id is None and p.met_location is None
