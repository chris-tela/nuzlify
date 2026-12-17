"""Detection gaps."""

import pytest

from pokesave.detect import detect
from tests import app_parse, savegen
from tests.savegen import MonSpec, Save
from tests.test_oracle_fixtures import FIELDS, compare


@pytest.mark.fixtures
def test_diamond_1mb_dump_detected(fixture_save):
    # A 1 MiB flash dump: the first 512 KiB is the save, the rest was never written.
    data = fixture_save("gen4_diamond_save.sav").read_bytes()
    assert len(data) == 0x100000
    assert detect(data) == (4, "Diamond/Pearl")


@pytest.mark.savegen
@pytest.mark.fixtures
def test_diamond_1mb_dump_matches_pkhex_on_first_half(tmp_path, fixture_save):
    data = fixture_save("gen4_diamond_save.sav").read_bytes()
    (tmp_path / "half.sav").write_bytes(data[:0x80000])
    oracle = savegen.pkhex_snapshot(tmp_path / "half.sav")
    assert compare(app_parse.parse_bytes(data), oracle, FIELDS) == {}


def test_1mb_file_with_garbage_first_half_rejected():
    with pytest.raises(ValueError):
        detect(bytes(0x100000))


@pytest.mark.savegen
def test_japanese_gen1_rejected_or_parsed(tmp_path):
    core = savegen.load_pkhex()
    sav = Save(core.BlankSaveFile.Get(core.GameVersion.RD, "TESTER", core.LanguageID.Japanese))
    sav.add_party(MonSpec(species=16, level=3))
    sav.add_box(MonSpec(species=19, level=2), box=0, slot=0)
    data = sav.export(tmp_path / "jp.sav")
    try:
        save = app_parse.parse_bytes(data)
    except ValueError as e:
        assert "Japanese" in str(e)
    else:
        assert [p.species_id for p in save.party] == [16]
