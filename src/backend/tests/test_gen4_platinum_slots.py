"""Platinum party/box slots written by PKHeX are read by the app."""
import pytest

from tests import app_parse, savegen
from tests.savegen import MonSpec


def _counts_app_vs_pkhex(tmp_path, template_path):
    sav = savegen.from_template(template_path)
    sav.add_party(MonSpec(species=399, level=3, met_location=16), slot=0)
    sav.add_box(MonSpec(species=396, level=4, met_location=16), box=0, slot=0)
    sav.export(tmp_path / "pt.sav")
    oracle = savegen.pkhex_snapshot(tmp_path / "pt.sav")
    app = app_parse.parse(tmp_path / "pt.sav")
    app_counts = (len(app.party), sum(len(v) for v in app.boxes.values()))
    oracle_counts = (len(oracle["party"]), sum(len(v) for v in oracle["boxes"].values()))
    return app, app_counts, oracle_counts


@pytest.mark.savegen
@pytest.mark.fixtures
def test_pt_first_save_party_and_box(tmp_path, fixture_save):
    app, got, want = _counts_app_vs_pkhex(tmp_path, fixture_save("gen4_platinum_first-save.sav"))
    assert got == want
    assert app.party[0].species_id == 399


@pytest.mark.savegen
@pytest.mark.fixtures
def test_pt_piplup_box_slot(tmp_path, fixture_save):
    app, got, want = _counts_app_vs_pkhex(tmp_path, fixture_save("gen4_platinum_piplup-get.sav"))
    assert got == want
    boxed = [m for v in app.boxes.values() for m in v]
    assert any(m.species_id == 396 and m.box == 0 and m.slot == 0 for m in boxed)
