"""Day-Care and Battle Box Pokémon are read and imported as owned.

The oracle test compares every fixture's Day-Care and Battle Box against
PKHeX; these tests pin a few known examples and the import behaviour.
The HGSS Pokéwalker isn't covered: no documented save location to verify
against.
"""
import pytest

from tests import app_parse

pytestmark = [pytest.mark.fixtures]


@pytest.mark.parametrize(
    "fixture,expected",
    [
        ("gen1_red-blue_save.sav", [(92, 49)]),            # Gastly; level from EXP, not the deposit level
        ("gen2_crystal_save.sav", [(11, 55), (41, 55)]),   # Metapod, Zubat (two slots)
        ("gen4_pearl_testing-pearlsav.sav", [(132, 53), (199, 33)]),
        ("gen6_y_tid-43215.sav", [(160, 50), (132, 100)]),
    ],
)
def test_daycare_pokemon(fixture_save, fixture, expected):
    save = app_parse.parse(fixture_save(fixture))
    assert [(p.species_id, p.level) for p in save.daycare] == expected
    assert all(p.location == "Day-Care" and p.box is None for p in save.daycare)


def test_battle_box_pokemon(fixture_save):
    save = app_parse.parse(fixture_save("gen6_y_tid-43215.sav"))
    assert [(p.species_id, p.slot) for p in save.battle_box] == [(505, 0), (299, 1), (587, 2), (299, 3)]
    assert all(p.location == "Battle Box" for p in save.battle_box)


def test_daycare_and_battle_box_import_as_owned(fixture_save):
    from api.save_import import parse_save_file

    data = fixture_save("gen6_y_tid-43215.sav").read_bytes()
    save = app_parse.parse_bytes(data)
    preview = parse_save_file(data)
    owned = len(save.party) + sum(len(v) for v in save.boxes.values()) + len(save.daycare) + len(save.battle_box)
    assert len(preview["pokemon"]) == owned
    extra = preview["pokemon"][-(len(save.daycare) + len(save.battle_box)):]
    assert all(p["status"] == "Stored" for p in extra)
    assert [p["poke_id"] for p in extra] == [160, 132, 505, 299, 587, 299]
