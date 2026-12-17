"""Damaged saves.

Contract: the parser either raises ValueError with a readable message, or
returns the same Pokémon (species and PID per slot) that PKHeX reads from
the copy that survives. Parsing into different data is a failure.
"""
from __future__ import annotations

import struct
from pathlib import Path

import pytest

from pokesave.detect import detect
from tests import app_parse, corruption, savegen
from tests.savegen import MonSpec

GEN3_TEMPLATES = ["gen3_emerald_save.sav", "gen3_firered_save.sav", "gen3_ruby_save.sav", "gen3_leafgreen_save.sav"]


def _mons_app(save) -> list[tuple]:
    out = [("party", p.slot, p.species_id, p.pid) for p in save.party]
    for mons in save.boxes.values():
        out += [(m.box, m.slot, m.species_id, m.pid) for m in mons]
    return sorted(out, key=str)


def _mons_pkhex(snap: dict) -> list[tuple]:
    out = [("party", m["slot"], m["species"], m["pid"]) for m in snap["party"]]
    for mons in snap["boxes"].values():
        out += [(m["box"], m["slot"], m["species"], m["pid"]) for m in mons]
    return sorted(out, key=str)


def _pkhex_of(tmp_path: Path, data: bytes, name: str) -> dict:
    p = tmp_path / name
    p.write_bytes(data)
    return savegen.pkhex_snapshot(p)


def _with_marker(tmp_path, fixture_save, template) -> bytes:
    """A template with a recognisable Pokémon in the party, written by PKHeX.

    PKHeX writes both slots' sector order, so each slot differs only by what
    the original game had there; the marker lands in the active slot.
    """
    sav = savegen.from_template(fixture_save(template))
    sav.add_party(MonSpec(species=151, level=50, pid=0xFEEDBEEF), slot=0)
    return sav.export(tmp_path / "marked.sav")


# ── Gen 3 ────────────────────────────────────────────────────────────────────


@pytest.mark.savegen
@pytest.mark.fixtures
@pytest.mark.parametrize("template", GEN3_TEMPLATES)
def test_gen3_reads_newest_slot(tmp_path, fixture_save, template):
    data = fixture_save(template).read_bytes()
    assert _mons_app(app_parse.parse_bytes(data)) == _mons_pkhex(savegen.pkhex_snapshot(fixture_save(template)))


@pytest.mark.savegen
@pytest.mark.fixtures
@pytest.mark.parametrize("template", GEN3_TEMPLATES)
def test_gen3_backup_made_newer(tmp_path, fixture_save, template):
    data = corruption.make_gen3_backup_newer(fixture_save(template).read_bytes())
    assert _mons_app(app_parse.parse_bytes(data)) == _mons_pkhex(_pkhex_of(tmp_path, data, "b.sav"))


@pytest.mark.savegen
@pytest.mark.fixtures
@pytest.mark.parametrize("template", GEN3_TEMPLATES)
@pytest.mark.parametrize("slot", [0, 1])
def test_gen3_broken_slot_falls_back(tmp_path, fixture_save, template, slot):
    data = fixture_save(template).read_bytes()
    broken = corruption.break_gen3_slot(data, slot)
    expected = _pkhex_of(tmp_path, corruption.remove_gen3_slot(data, slot), "survivor.sav")
    assert _mons_app(app_parse.parse_bytes(broken)) == _mons_pkhex(expected)


@pytest.mark.fixtures
def test_gen3_two_broken_slots_rejected(fixture_save):
    data = fixture_save("gen3_emerald_save.sav").read_bytes()
    data = corruption.break_gen3_slot(corruption.break_gen3_slot(data, 0), 1)
    with pytest.raises(ValueError, match="corrupt"):
        app_parse.parse_bytes(data)


# ── Gen 4 ────────────────────────────────────────────────────────────────────

GEN4 = {
    # template: (general size, storage start, storage size) per PKHeX SAV4DP/Pt/HGSS
    "gen4_diamond_tid-37473-d.sav": (0xC100, 0xC100, 0x121E0),
    "gen4_platinum_tid-30403-pl.sav": (0xCF2C, 0xCF2C, 0x121E4),
    "gen4_heartgold_heart-gold-tid-53135-hg.sav": (0xF628, 0xF700, 0x12310),
}


@pytest.mark.savegen
@pytest.mark.fixtures
@pytest.mark.parametrize("template", list(GEN4))
@pytest.mark.parametrize("block", ["general", "storage"])
@pytest.mark.parametrize("partition", [0, 1])
def test_gen4_broken_block_falls_back(tmp_path, fixture_save, template, block, partition):
    gsize, sstart, ssize = GEN4[template]
    start, size = (0, gsize) if block == "general" else (sstart, ssize)
    data = fixture_save(template).read_bytes()
    broken = corruption.break_gen4_block(data, partition, start, size)
    expected = _pkhex_of(
        tmp_path, corruption.set_gen4_counters(data, partition, start, size, 0xFFFFFFFF), "survivor.sav"
    )
    assert _mons_app(app_parse.parse_bytes(broken)) == _mons_pkhex(expected)


# ── Files that aren't a valid save ───────────────────────────────────────────


@pytest.mark.savegen
def test_gen1_bad_checksum_rejected(tmp_path):
    sav = savegen.blank("RD")
    sav.add_party(MonSpec(species=16, level=3))
    sav.add_box(MonSpec(species=19, level=2), box=0, slot=0)
    data = bytearray(sav.export(tmp_path / "r.sav"))
    data[0x2600] ^= 0xFF
    with pytest.raises(ValueError, match="checksum"):
        app_parse.parse_bytes(bytes(data))


@pytest.mark.savegen
def test_crystal_rtc_footer_accepted(tmp_path):
    sav = savegen.blank("C")
    sav.add_party(MonSpec(species=161, level=3, met_location=2))
    sav.add_box(MonSpec(species=19, level=2), box=0, slot=0)
    data = corruption.append(sav.export(tmp_path / "c.sav"), bytes(range(0x2C)))
    assert app_parse.parse_bytes(data).party[0].species_id == 161


@pytest.mark.fixtures
def test_dsv_footer_accepted(fixture_save):
    dsv = fixture_save("gen4_diamond_2.dsv").read_bytes()
    footer = dsv[0x80000:]
    assert footer, "expected a DeSmuME footer past 0x80000"
    base = fixture_save("gen4_diamond_tid-37473-d.sav").read_bytes()
    assert app_parse.parse_bytes(base + footer).trainer.id == app_parse.parse_bytes(base).trainer.id


@pytest.mark.savegen
def test_3ds_without_beef_rejected(tmp_path):
    # Limit L14: PKHeX blank Gen 6 saves have no BEEF footer; real ones do.
    sav = savegen.blank("X")
    sav.add_party(MonSpec(species=661, level=3, met_location=12))
    with pytest.raises(ValueError):
        app_parse.parse_bytes(sav.export(tmp_path / "x.sav"))


@pytest.mark.fixtures
def test_3ds_real_save_has_beef_and_parses(fixture_save):
    data = fixture_save("gen6_x_zapdos-file.sav").read_bytes()
    assert struct.unpack_from("<I", data, len(data) - 0x1F0)[0] == 0x42454546
    assert app_parse.parse_bytes(data).trainer.name


@pytest.mark.fixtures
def test_3ds_stripped_beef_rejected(fixture_save):
    data = corruption.strip_beef(fixture_save("gen6_x_zapdos-file.sav").read_bytes())
    with pytest.raises(ValueError):
        app_parse.parse_bytes(data)


@pytest.mark.fixtures
def test_3ds_partition_image_rejected_with_hint(fixture_save):
    data = corruption.prepend_3ds_partition_header(fixture_save("gen6_x_zapdos-file.sav").read_bytes())
    with pytest.raises(ValueError, match="decrypted main"):
        app_parse.parse_bytes(data)


@pytest.mark.fixtures
@pytest.mark.parametrize(
    "template", ["gen1_red_save.sav", "gen2_crystal_save.sav", "gen3_emerald_save.sav",
                 "gen4_platinum_tid-30403-pl.sav", "gen5_white_save.sav", "gen6_x_zapdos-file.sav"]
)
def test_truncated_rejected(fixture_save, template):
    data = fixture_save(template).read_bytes()
    for n in range(0x1000, len(data) * 9 // 10, 0x1000):
        if template.startswith("gen3_") and n == 0x10000:
            continue  # exactly one slot: indistinguishable from a real half-size Gen 3 save
        cut = corruption.truncate(data, n)
        try:
            generation, _ = detect(cut)
        except ValueError:
            continue
        # Gen 7 detection (out of scope, left untouched) accepts sizes within
        # 5% of a Sun/Moon save, so some cut-down Gen 4/5 files land there.
        if generation == 7:
            continue
        with pytest.raises(ValueError):
            app_parse.parse_bytes(cut)


@pytest.mark.parametrize("size", [0, 0x8000, 0x20000, 0x80000, 0x65600])
def test_zero_file_rejected(size):
    with pytest.raises(ValueError):
        app_parse.parse_bytes(bytes(size))


@pytest.mark.fixtures
def test_bad_pokemon_checksum_slot_skipped(fixture_save):
    # PKHeX reads a Pokémon record whose checksum fails as an empty slot.
    from tests.test_oracle_fixtures import compare, FIELDS

    path = fixture_save("gen3_emerald_saves-esmeralda-fidenc-1985227.sav")
    assert compare(app_parse.parse(path), savegen.pkhex_snapshot(path), FIELDS) == {}
