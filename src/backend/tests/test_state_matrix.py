"""Unusual but legitimate game states, in every generation.

Each case builds a save PKHeX can write, then the app's reading must match
PKHeX's: same Pokémon in the same slots, and the same egg, shiny, Pokérus,
HP and level values.
"""
from __future__ import annotations

import struct
from pathlib import Path

import pytest

from tests import app_parse, savegen
from tests.save_fixtures import fixture_path
from tests.savegen import MonSpec

pytestmark = [pytest.mark.savegen]

GAMES = {
    "RD": None,
    "C": None,
    "E": "gen3_emerald_save.sav",
    "Pt": "gen4_platinum_tid-30403-pl.sav",
    "HG": "gen4_heartgold_heart-gold-tid-53135-hg.sav",
    "B2": None,
    "X": "gen6_x_zapdos-file.sav",
}
ALL = list(GAMES)
GEN3_UP = [v for v in GAMES if v not in ("RD", "C")]


def _start(version: str):
    template = GAMES[version]
    if template:
        path = fixture_path(template)
        if not path.exists():
            pytest.skip(f"template missing: {path}")
        return savegen.from_template(path)
    return savegen.blank(version)


def _gen12_filler(sav):
    """Gen 1/2 saves need a party Pokémon and one in the current box (box 0)."""
    if sav.generation <= 2:
        if int(sav.raw.PartyCount) == 0:
            sav.add_party(MonSpec(species=19, level=5))
        if sav._current_box_count() == 0:
            sav.add_box(MonSpec(species=19, level=5), box=int(sav.raw.CurrentBox), slot=0)


def _app_mons(save) -> dict:
    out = {("party", p.slot): p for p in save.party}
    for mons in save.boxes.values():
        out.update({(m.box, m.slot): m for m in mons})
    return out


def _oracle_mons(snap: dict) -> dict:
    out = {("party", m["slot"]): m for m in snap["party"]}
    for mons in snap["boxes"].values():
        out.update({(m["box"], m["slot"]): m for m in mons})
    return out


def _assert_matches_pkhex(save, snap: dict, keys=None) -> dict:
    """Same Pokémon in the same slots, and the same state values."""
    app, oracle = _app_mons(save), _oracle_mons(snap)
    assert set(app) == set(oracle), (
        f"slots differ: app-only {sorted(set(app) - set(oracle), key=str)[:5]}, "
        f"PKHeX-only {sorted(set(oracle) - set(app), key=str)[:5]}"
    )
    gen = snap["generation"]
    wrong = []
    for k in keys or app:
        a, o = app[k], oracle[k]
        pairs = [("species", a.species_id, o["species"]), ("level", a.level, o["level"]), ("egg", a.is_egg, o["is_egg"])]
        if gen >= 2:
            pairs += [("shiny", a.is_shiny, o["is_shiny"]), ("pokerus", a.pokerus, o["pokerus"])]
        if k[0] == "party":
            pairs.append(("hp", a.hp, o["hp"]))
        wrong += [(k, f, av, ov) for f, av, ov in pairs if av != ov]
    assert not wrong, f"{len(wrong)} values differ (slot, field, app, PKHeX): {wrong[:8]}"
    return app


def _export_and_read(tmp_path: Path, sav):
    _gen12_filler(sav)
    data = sav.export(tmp_path / "s.sav")
    return app_parse.parse_bytes(data), sav.snapshot(), data


# ── Boxes ────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("version", ALL)
def test_every_box_full(tmp_path, version):
    sav = _start(version)
    per_box, boxes = int(sav.raw.BoxSlotCount), int(sav.raw.BoxCount)
    for b in range(boxes):
        for s in range(per_box):
            sav.add_box(MonSpec(species=1 + (b * per_box + s) % 150, level=10, pid=0x50000 + b * 64 + s), box=b, slot=s)
    save, snap, _ = _export_and_read(tmp_path, sav)
    _assert_matches_pkhex(save, snap)
    assert sum(len(v) for v in save.boxes.values()) == boxes * per_box


@pytest.mark.parametrize("version", ALL)
def test_last_slot_of_last_box(tmp_path, version):
    sav = _start(version)
    last_box, last_slot = int(sav.raw.BoxCount) - 1, int(sav.raw.BoxSlotCount) - 1
    if sav.generation <= 2:
        last_slot = 0  # Gen 1/2 boxes are packed lists: an only Pokémon sits at index 0
    sav.add_box(MonSpec(species=25, level=33, pid=0x600D), box=last_box, slot=last_slot)
    save, snap, _ = _export_and_read(tmp_path, sav)
    app = _assert_matches_pkhex(save, snap)
    assert app[(last_box, last_slot)].species_id == 25


@pytest.mark.parametrize("version", ["RD", "C"])
@pytest.mark.parametrize("current", [0, 5, 11])
def test_gen12_current_box_index(tmp_path, version, current):
    # Gen 1/2 mirror the current box elsewhere in the save; every index must read the same.
    sav = savegen.blank(version)
    sav.add_party(MonSpec(species=16, level=5))
    for b in (0, current, int(sav.raw.BoxCount) - 1):
        sav.add_box(MonSpec(species=19 + b, level=5 + b, pid=0x700 + b), box=b, slot=0)
    sav.raw.CurrentBox = current
    save, snap, _ = _export_and_read(tmp_path, sav)
    _assert_matches_pkhex(save, snap)


# ── Party ────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("version", GEN3_UP)
def test_empty_party(tmp_path, version):
    # A save from before choosing a starter. (Gen 1/2 can't be generated this
    # way: PKHeX writes an empty Gen 1/2 party it can't read back.)
    sav = _start(version)
    sav.clear_party()
    save, snap, _ = _export_and_read(tmp_path, sav)
    assert save.party == []
    _assert_matches_pkhex(save, snap)


@pytest.mark.parametrize("version", ALL)
def test_party_of_eggs(tmp_path, version):
    sav = _start(version)
    for slot in range(6):
        sav.add_party(MonSpec(species=172 if sav.generation >= 2 else 25, level=1, is_egg=sav.generation >= 2,
                              pid=0x800 + slot), slot=slot)
    save, snap, _ = _export_and_read(tmp_path, sav)
    _assert_matches_pkhex(save, snap)
    if sav.generation >= 2:
        assert all(p.is_egg for p in save.party) and len(save.party) == 6


@pytest.mark.parametrize("version", ALL)
def test_fainted_party_member(tmp_path, version):
    # 0 HP is the only "fainted" signal a save has; it must survive parsing.
    sav = _start(version)
    sav.add_party(MonSpec(species=19, level=20, pid=0x900), slot=0)
    sav.add_party(MonSpec(species=16, level=20, pid=0x901), slot=1)
    pk = sav.raw.GetPartySlotAtIndex(1)
    pk.Stat_HPCurrent = 0
    if sav.generation >= 3:
        pk.RefreshChecksum()
    sav.raw.SetPartySlotAtIndex(pk, 1)
    save, snap, _ = _export_and_read(tmp_path, sav)
    _assert_matches_pkhex(save, snap)
    assert save.party[1].hp == 0 and save.party[0].hp > 0


# ── Pokémon state ────────────────────────────────────────────────────────────


@pytest.mark.parametrize("version", [v for v in ALL if v != "RD"])
def test_shiny_and_pokerus(tmp_path, version):
    sav = _start(version)
    sav.add_party(MonSpec(species=19, level=20, pid=0xA00), slot=0)
    pk = sav.raw.GetPartySlotAtIndex(0)
    pk.SetShiny()
    pk.PokerusStrain, pk.PokerusDays = 1, 2
    pk.RefreshChecksum()
    sav.raw.SetPartySlotAtIndex(pk, 0)
    save, snap, _ = _export_and_read(tmp_path, sav)
    _assert_matches_pkhex(save, snap)
    assert save.party[0].is_shiny and save.party[0].pokerus


@pytest.mark.parametrize("version", ALL)
def test_level_100_max_exp(tmp_path, version):
    sav = _start(version)
    sav.add_party(MonSpec(species=149, level=100, pid=0xB00), slot=0)
    sav.add_box(MonSpec(species=149, level=100, pid=0xB01), box=1, slot=0)
    save, snap, _ = _export_and_read(tmp_path, sav)
    app = _assert_matches_pkhex(save, snap)
    assert app[("party", 0)].level == 100 and app[(1, 0)].level == 100


# ── Save counters (which copy is newest) ─────────────────────────────────────

G3_SLOT, G3_SECTOR = 0xE000, 0x1000


def _set_gen3_counters(data: bytes, a: int, b: int) -> bytes:
    out = bytearray(data)
    for slot, value in ((0, a), (1, b)):
        for i in range(14):
            struct.pack_into("<I", out, slot * G3_SLOT + i * G3_SECTOR + 0xFFC, value)
    return bytes(out)


@pytest.mark.fixtures
@pytest.mark.parametrize("a,b", [(7, 7), (0xFFFFFFFE, 0xFFFFFFFF), (0xFFFFFFFF, 0xFFFFFFFE), (0xFFFFFFFF, 3)])
def test_gen3_counter_edges(tmp_path, fixture_save, a, b):
    data = _set_gen3_counters(fixture_save("gen3_emerald_save.sav").read_bytes(), a, b)
    (tmp_path / "c.sav").write_bytes(data)
    _assert_matches_pkhex(app_parse.parse_bytes(data), savegen.pkhex_snapshot(tmp_path / "c.sav"))


GEN4_BLOCKS = {  # template: (general size, storage start, storage size)
    "gen4_platinum_tid-30403-pl.sav": (0xCF2C, 0xCF2C, 0x121E4),
    "gen4_heartgold_heart-gold-tid-53135-hg.sav": (0xF628, 0xF700, 0x12310),
}


@pytest.mark.fixtures
@pytest.mark.parametrize("template", list(GEN4_BLOCKS))
@pytest.mark.parametrize("a,b", [(5, 5), (0xFFFFFFFE, 0xFFFFFFFF)])
def test_gen4_counter_edges(tmp_path, fixture_save, template, a, b):
    out = bytearray(fixture_save(template).read_bytes())
    gsize, sstart, ssize = GEN4_BLOCKS[template]
    for start, size in ((0, gsize), (sstart, ssize)):
        for partition, value in ((0, a), (1, b)):
            struct.pack_into("<II", out, partition * 0x40000 + start + size - 0x14, value, value)
    (tmp_path / "c.sav").write_bytes(bytes(out))
    _assert_matches_pkhex(app_parse.parse_bytes(bytes(out)), savegen.pkhex_snapshot(tmp_path / "c.sav"))
