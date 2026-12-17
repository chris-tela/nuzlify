"""Nicknames and trainer names decode like the games.

Every character PKHeX can store in a generation is written as a nickname
(and, in Gen 3+, as the original-trainer name) and must read back as the
same text. Characters a game can't store are skipped: PKHeX drops them.

PKHeX shows a few Gen 1/2 glyphs with placeholder characters ('{' for the
PK glyph, '@' for Po, and so on); the app shows what the glyph means, so the
comparison maps PKHeX's placeholders through the same DISPLAY table.
"""
from __future__ import annotations

import pytest

from pokesave.encoding.tables import GEN12_DISPLAY
from tests import app_parse, savegen
from tests.save_fixtures import fixture_path
from tests.savegen import MonSpec

pytestmark = [pytest.mark.savegen]

CANDIDATES = (
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
    " !?.,-'\"/:;()&%+=#@~^*[]<>_|"
    "♂♀…“”‘’×÷·°€$¥«»"
    "ÀÁÂÄÇÈÉÊËÌÍÎÏÑÒÓÔÖÙÚÛÜßàáâäçèéêëìíîïñòóôöùúûüŒœªº¡¿"
    "♠♣♥♦★♪"
)

GAMES = {
    "RD": None,
    "C": None,
    "E": "gen3_emerald_save.sav",
    "FR": "gen3_firered_save.sav",
    "HG": "gen4_heartgold_heart-gold-tid-53135-hg.sav",
    "Pt": "gen4_platinum_tid-30403-pl.sav",
    "B2": None,
    "X": "gen6_x_zapdos-file.sav",
}


def _start(version):
    template = GAMES[version]
    if template:
        path = fixture_path(template)
        if not path.exists():
            pytest.skip(f"template missing: {path}")
        return savegen.from_template(path)
    return savegen.blank(version)


def _display(gen: int, text: str) -> str:
    if gen > 2:
        return text
    return "".join(GEN12_DISPLAY.get(c, c) for c in text)


@pytest.mark.parametrize("version", list(GAMES))
def test_every_storable_character_in_nicknames(tmp_path, version):
    sav = _start(version)
    gen = sav.generation
    if gen <= 2:
        sav.add_party(MonSpec(species=19, level=5))
    per_box = int(sav.raw.BoxSlotCount)
    expected = {}
    for i, ch in enumerate(CANDIDATES):
        box, slot = 1 + i // per_box, i % per_box
        pk = sav.build_pkm(MonSpec(species=19, level=5, pid=0x40000 + i))
        pk.Nickname = f"A{ch}B"
        pk.IsNicknamed = True
        pk.RefreshChecksum()
        sav.raw.SetBoxSlotAtIndex(pk, box, slot)
        stored = str(sav.raw.GetBoxSlotAtIndex(box, slot).Nickname)
        if stored == f"A{ch}B":  # the game can store it
            expected[(box, slot)] = (ch, _display(gen, stored))
    if gen <= 2:
        sav.add_box(MonSpec(species=19, level=5), box=0, slot=0)
    save = app_parse.parse_bytes(sav.export(tmp_path / "s.sav"))
    app = {(m.box, m.slot): m for mons in save.boxes.values() for m in mons}

    wrong = []
    for key, (ch, want) in expected.items():
        got = app[key].nickname or app[key].species
        if got != want:
            wrong.append(f"{ch!r}->{got[1:-1]!r}")
    assert not wrong, f"{len(wrong)} of {len(expected)} storable characters wrong: {' '.join(wrong)}"


@pytest.mark.parametrize("version", [v for v in GAMES if v not in ("RD", "C")])
def test_every_storable_character_in_ot_names(tmp_path, version):
    sav = _start(version)
    per_box = int(sav.raw.BoxSlotCount)
    expected = {}
    for i, ch in enumerate(CANDIDATES):
        box, slot = 1 + i // per_box, i % per_box
        pk = sav.build_pkm(MonSpec(species=19, level=5, pid=0x50000 + i, ot_is_player=False))
        pk.OriginalTrainerName = f"A{ch}B"
        pk.RefreshChecksum()
        sav.raw.SetBoxSlotAtIndex(pk, box, slot)
        stored = str(sav.raw.GetBoxSlotAtIndex(box, slot).OriginalTrainerName)
        if stored == f"A{ch}B":
            expected[(box, slot)] = (ch, stored)
    save = app_parse.parse_bytes(sav.export(tmp_path / "s.sav"))
    app = {(m.box, m.slot): m for mons in save.boxes.values() for m in mons}
    wrong = [f"{ch!r}->{app[k].ot_name[1:-1]!r}" for k, (ch, want) in expected.items() if app[k].ot_name != want]
    assert not wrong, f"{len(wrong)} of {len(expected)} storable OT-name characters wrong: {' '.join(wrong)}"


def test_gen12_display_glyphs():
    from pokesave.encoding.gen1 import decode_string, decode_string_gen2

    # 0xE1 0xE2 are the PK and MN glyphs; 0x70 0x71 are Po and Ke (PKHeX StringConverter1).
    assert decode_string(bytes([0xE1, 0xE2, 0x70, 0x71, 0x50])) == "PKMNPoKe"
    # Gen 2 contraction glyph 0xD0 is ’d (PKHeX StringConverter2 LigatureENG, LAP apostrophe).
    assert decode_string_gen2(bytes([0x88, 0xD0, 0x50])) == "I’d"
