"""The parsed model exposes each Pokémon's raw origin data."""
from datetime import date

import pytest

from tests import app_parse, savegen
from tests.savegen import MonSpec


def _build(tmp_path, fixture_save, version, template):
    if template:
        return savegen.from_template(fixture_save(template))
    sav = savegen.blank(version)
    if sav.generation <= 2:
        sav.add_box(MonSpec(species=19, level=2), box=0, slot=0)
    return sav


@pytest.mark.savegen
@pytest.mark.parametrize(
    "version,template,met,egg",
    [
        ("E", "gen3_emerald_save.sav", 0x10, 0),
        ("D", "gen4_diamond_tid-37473-d.sav", 16, 0),
        ("B2", None, 124, 0),
        ("X", "gen6_x_zapdos-file.sav", 12, 60002),
    ],
)
def test_raw_ids_round_trip(tmp_path, fixture_save, version, template, met, egg):
    sav = _build(tmp_path, fixture_save, version, template)
    sav.add_party(MonSpec(species=25, level=5, met_location=met, egg_location=egg, pid=0xCAFEBABE, ec=0x0BADF00D))
    if sav.generation >= 4:
        pk = sav.raw.GetPartySlotAtIndex(0)
        pk.MetYear, pk.MetMonth, pk.MetDay = 24, 5, 17
        pk.RefreshChecksum()
        sav.raw.SetPartySlotAtIndex(pk, 0)
    sav.export(tmp_path / "s.sav")
    expected = sav.snapshot()["party"][0]

    p = app_parse.parse(tmp_path / "s.sav").party[0]

    assert p.pid == 0xCAFEBABE
    assert p.met_location_id == met
    assert p.egg_location_id == (egg if sav.generation >= 4 else None)
    assert p.encryption_constant == (0x0BADF00D if sav.generation >= 6 else None)
    assert p.ot_sid == sav.sid16
    assert p.origin_game_id == expected["version"]
    assert p.met_date == (date(2024, 5, 17) if sav.generation >= 4 else None)
    assert p.box is None and p.slot == 0


@pytest.mark.savegen
def test_gen1_has_no_origin_ids(tmp_path):
    sav = savegen.blank("RD")
    sav.add_party(MonSpec(species=16, level=3))
    sav.add_box(MonSpec(species=19, level=2), box=0, slot=0)
    sav.export(tmp_path / "r.sav")
    p = app_parse.parse(tmp_path / "r.sav").party[0]
    assert (p.pid, p.encryption_constant, p.ot_sid, p.met_location_id) == (None, None, None, None)
    assert (p.egg_location_id, p.met_date, p.origin_game_id) == (None, None, None)


@pytest.mark.savegen
def test_box_and_slot_recorded(tmp_path):
    sav = savegen.blank("B2")
    sav.add_box(MonSpec(species=504, level=3, met_location=124), box=2, slot=7)
    sav.export(tmp_path / "b2.sav")
    save = app_parse.parse(tmp_path / "b2.sav")
    (p,) = [m for mons in save.boxes.values() for m in mons]
    assert (p.box, p.slot) == (2, 7)


@pytest.mark.savegen
def test_gen1_box_index_and_list_slot(tmp_path):
    sav = savegen.blank("RD")
    sav.add_party(MonSpec(species=16, level=3))
    sav.add_box(MonSpec(species=19, level=2), box=0, slot=0)
    sav.add_box(MonSpec(species=21, level=4), box=0, slot=1)
    sav.export(tmp_path / "r.sav")
    save = app_parse.parse(tmp_path / "r.sav")
    spearow = next(m for mons in save.boxes.values() for m in mons if m.species_id == 21)
    assert (spearow.box, spearow.slot) == (0, 1)


@pytest.mark.savegen
@pytest.mark.parametrize("version", ["RD", "C", "B2"])
def test_party_slots_numbered(tmp_path, version):
    sav = savegen.blank(version)
    sav.add_party(MonSpec(species=16, level=3), slot=0)
    sav.add_party(MonSpec(species=19, level=3), slot=1)
    if sav.generation <= 2:
        sav.add_box(MonSpec(species=19, level=2), box=0, slot=0)
    sav.export(tmp_path / "s.sav")
    party = app_parse.parse(tmp_path / "s.sav").party
    assert [(p.box, p.slot) for p in party] == [(None, 0), (None, 1)]
