"""Checks that the PKHeX save generator itself works."""
import os
from pathlib import Path

import pytest

from tests import savegen
from tests.savegen import MonSpec


@pytest.mark.savegen
def test_blank_red_round_trips_party(tmp_path):
    sav = savegen.blank("RD")
    sav.add_party(MonSpec(species=16, level=3))
    sav.add_box(MonSpec(species=19, level=2), box=0, slot=0)
    sav.export(tmp_path / "r.sav")
    snap = savegen.pkhex_snapshot(tmp_path / "r.sav")
    assert snap["party"][0]["species"] == 16 and snap["party"][0]["level"] == 3


@pytest.mark.savegen
@pytest.mark.fixtures
def test_emerald_template_sets_met_location_and_flag(tmp_path, fixture_save):
    sav = savegen.from_template(fixture_save("gen3_emerald_save.sav"))
    sav.add_party(MonSpec(species=261, level=2, met_location=0x10))
    sav.set_flag(0x500 + 318)
    sav.export(tmp_path / "e.sav")
    snap = savegen.pkhex_snapshot(tmp_path / "e.sav")
    assert snap["party"][0]["species"] == 261
    assert snap["party"][0]["met_location"] == 0x10
    reloaded = savegen.from_template(tmp_path / "e.sav")
    assert reloaded.get_flag(0x500 + 318)


@pytest.mark.savegen
def test_box_slot_round_trips(tmp_path):
    sav = savegen.blank("B2")
    sav.add_box(MonSpec(species=504, level=3, met_location=124), box=2, slot=7)
    sav.export(tmp_path / "b2.sav")
    snap = savegen.pkhex_snapshot(tmp_path / "b2.sav")
    (mon,) = snap["boxes"][2]
    assert (mon["species"], mon["box"], mon["slot"], mon["met_location"]) == (504, 2, 7, 124)


@pytest.mark.savegen
def test_crystal_round_trips_met_location(tmp_path):
    sav = savegen.blank("C")
    sav.add_party(MonSpec(species=161, level=3, met_location=2))
    sav.add_box(MonSpec(species=19, level=2), box=0, slot=0)
    sav.export(tmp_path / "c.sav")
    snap = savegen.pkhex_snapshot(tmp_path / "c.sav")
    assert (snap["party"][0]["species"], snap["party"][0]["met_location"]) == (161, 2)


@pytest.mark.savegen
def test_gen12_export_refuses_unreloadable_file(tmp_path):
    # PKHeX writes empty Gen 1/2 lists without a terminator; fail loudly.
    sav = savegen.blank("RD")
    sav.add_party(MonSpec(species=16, level=3))
    with pytest.raises(ValueError, match="current box"):
        sav.export(tmp_path / "r.sav")


@pytest.mark.savegen
@pytest.mark.parametrize("version", ["RD", "C", "B2", "X", "OR"])
def test_blank_export_sizes(tmp_path, version):
    expected = {"RD": 0x8000, "C": 0x8000, "B2": 0x80000, "X": 0x65600, "OR": 0x76000}
    sav = savegen.blank(version)
    sav.add_party(MonSpec(species=16, level=3))
    sav.add_box(MonSpec(species=19, level=2), box=0, slot=0)
    assert len(sav.export(tmp_path / "s.sav")) == expected[version]


@pytest.mark.savegen
def test_blank_gen6_in_memory_snapshot():
    # Limit L14: PKHeX can't reload a blank Gen 6 save (no BEEF footer), so
    # tests read the in-memory object instead.
    sav = savegen.blank("X")
    sav.add_party(MonSpec(species=661, level=3, met_location=12, ec=0x0BADF00D))
    p = sav.snapshot()["party"][0]
    assert (p["species"], p["met_location"], p["ec"]) == (661, 12, 0x0BADF00D)


@pytest.mark.savegen
@pytest.mark.parametrize("version", ["E", "FR", "Pt", "HG"])
def test_blank_gen3_gen4_export_still_unsupported(version):
    # Limit L15: re-check on every PKHeX upgrade; delete this test when export
    # starts working, and switch Gen 3/4 tests from templates to blanks.
    with pytest.raises(Exception, match="out of the range"):
        savegen.blank(version).export(Path(os.devnull))
