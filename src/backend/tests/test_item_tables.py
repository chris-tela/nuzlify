"""Held-item IDs from Gen 5-7 saves resolve to real item names.

Gen 6 and 7 used to read items with the Gen 5 table, which stopped at ID 536
and had several ranges shifted (Eviolite at 437 instead of 538), so mega
stones, Z-crystals and many Gen 5 items were imported as "Item #<id>". The
tables are now generated from PKHeX and PokeAPI (scripts/build_modern_item_tables.py).
"""
from __future__ import annotations

import pytest

from pokesave.data.items import GEN2_ITEMS, GEN5_ITEMS, GEN6_ITEMS, GEN7_ITEMS
from pokesave.parsers import gen5, gen6, gen7
from tests import app_parse, savegen
from tests.savegen import MonSpec

# (item ID, name) pairs seen as "item-#<id>" placeholders on real imports.
GEN5_CASES = [(538, "Eviolite"), (540, "Rocky Helmet"), (117, "Shock Drive"), (548, "Fire Gem")]
GEN6_CASES = [(657, "Gardevoirite"), (665, "Medichamite"), (752, "Swampertite"), (571, "Pretty Feather")]
GEN7_CASES = [(776, "Normalium Z"), (925, "Lycanium Z"), (914, "Grass Memory")]


@pytest.mark.parametrize("item_id,name", GEN5_CASES)
def test_gen5_items(item_id, name):
    assert gen5._safe_item_name(item_id) == name


@pytest.mark.parametrize("item_id,name", GEN5_CASES + GEN6_CASES)
def test_gen6_items(item_id, name):
    assert gen6._safe_item_name(item_id) == name


@pytest.mark.parametrize("item_id,name", GEN5_CASES + GEN6_CASES + GEN7_CASES)
def test_gen7_items(item_id, name):
    assert gen7._safe_item_name(item_id) == name


def test_ranges_the_old_gen5_table_had_shifted():
    assert GEN5_ITEMS[137] == "Greet Mail"
    assert GEN5_ITEMS[420] == "HM01"
    assert GEN5_ITEMS[437] == "Pal Pad"


def test_each_generation_extends_the_last():
    assert max(GEN5_ITEMS) == 638 and max(GEN6_ITEMS) == 775
    assert all(GEN6_ITEMS[i] == n for i, n in GEN5_ITEMS.items() if i in GEN6_ITEMS)
    assert all(GEN7_ITEMS[i] == n for i, n in GEN6_ITEMS.items())
    assert 657 not in GEN5_ITEMS and 776 not in GEN6_ITEMS


def test_names_are_ascii():
    for table in (GEN5_ITEMS, GEN6_ITEMS, GEN7_ITEMS):
        assert all(name.isascii() for name in table.values())


@pytest.mark.savegen
@pytest.mark.parametrize("version,item_id,name", [
    ("B2", 538, "Eviolite"),
    ("US", 776, "Normalium Z"),
])
def test_held_item_round_trips_through_a_save(tmp_path, version, item_id, name):
    sav = savegen.blank(version)
    sav.add_party(MonSpec(species=282, level=40, held_item=item_id))
    sav.export(tmp_path / "s.sav")
    (mon,) = [p for p in app_parse.parse(tmp_path / "s.sav").party if p.species_id == 282]
    assert mon.held_item == name


@pytest.mark.savegen
@pytest.mark.fixtures
def test_gen6_held_item_round_trips_through_a_save(tmp_path, fixture_save):
    # PKHeX's blank Gen 6 saves have no block table, so start from a real X save.
    sav = savegen.from_template(fixture_save("gen6_x_zapdos-file.sav"))
    sav.add_party(MonSpec(species=282, level=40, held_item=657), slot=5)
    sav.export(tmp_path / "x.sav")
    party = app_parse.parse(tmp_path / "x.sav").party
    assert any(p.species_id == 282 and p.held_item == "Gardevoirite" for p in party)


# Gen 2 has unused slots inside the TM range: 0xC3 between TM04 and TM05, and
# 0xDC between TM28 and TM29 (pret pokecrystal constants/item_constants.asm).
# The old table skipped them, so TM05+ read one TM high and HMs two high.
@pytest.mark.parametrize("item_id,name", [
    (0xBF, "TM01"), (0xC2, "TM04"), (0xC3, "TM04 (Unused)"), (0xC4, "TM05"),
    (0xDB, "TM28"), (0xDC, "TM28 (Unused)"), (0xDD, "TM29"), (0xF2, "TM50"),
    (0xF3, "HM01"), (0xF9, "HM07"),
])
def test_gen2_tm_hm_ids(item_id, name):
    assert GEN2_ITEMS[item_id] == name


@pytest.mark.savegen
@pytest.mark.parametrize("item_id,name", [(0xC4, "TM05"), (0xF3, "HM01")])
def test_gen2_held_tm_round_trips_through_a_save(tmp_path, item_id, name):
    sav = savegen.blank("C")
    sav.add_party(MonSpec(species=25, level=20, held_item=item_id))
    sav.add_box(MonSpec(species=19, level=2), box=0, slot=0)  # PKHeX needs one to reload
    sav.export(tmp_path / "c.sav")
    (mon,) = [p for p in app_parse.parse(tmp_path / "c.sav").party if p.species_id == 25]
    assert mon.held_item == name
