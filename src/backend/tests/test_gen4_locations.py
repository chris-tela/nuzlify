"""Gen 4 met/egg locations and ball.

Pt/HGSS store the real location in the extended fields (PK4 0x44 egg,
0x46 met). The DP fields (0x7E, 0x80) hold 3002 "Faraway place" for any
location that doesn't exist in Diamond/Pearl. PKHeX G4PKM prefers the
extended value when it's non-zero. HGSS Apricorn and Sport Balls live in
a second ball byte (0x86); PKHeX shows the larger of the two.
"""
import pytest

from tests import app_parse, savegen
from tests.savegen import MonSpec


def _party0(tmp_path, fixture_save, template, spec):
    sav = savegen.from_template(fixture_save(template))
    sav.add_party(spec)
    sav.export(tmp_path / "s.sav")
    return app_parse.parse(tmp_path / "s.sav").party[0]


@pytest.mark.savegen
@pytest.mark.fixtures
def test_hgss_route29_extended(tmp_path, fixture_save):
    p = _party0(tmp_path, fixture_save, "gen4_heartgold_heart-gold-tid-53135-hg.sav",
                MonSpec(species=161, level=3, met_location=177))
    assert p.met_location_id == 177


@pytest.mark.savegen
@pytest.mark.fixtures
def test_platinum_route201_dp_field(tmp_path, fixture_save):
    p = _party0(tmp_path, fixture_save, "gen4_platinum_piplup-get.sav",
                MonSpec(species=399, level=3, met_location=16))
    assert p.met_location_id == 16


@pytest.mark.savegen
@pytest.mark.fixtures
def test_hgss_hatched_egg(tmp_path, fixture_save):
    p = _party0(tmp_path, fixture_save, "gen4_heartgold_heart-gold-tid-53135-hg.sav",
                MonSpec(species=172, level=1, met_location=182, egg_location=2000))
    assert p.egg_location_id == 2000
    assert p.met_location_id == 182


@pytest.mark.savegen
@pytest.mark.fixtures
def test_hgss_apricorn_ball(tmp_path, fixture_save):
    p = _party0(tmp_path, fixture_save, "gen4_heartgold_heart-gold-tid-53135-hg.sav",
                MonSpec(species=161, level=3, met_location=177, ball=17))
    assert p.pokeball == "Fast Ball"


@pytest.mark.savegen
@pytest.mark.fixtures
def test_diamond_location_unchanged(tmp_path, fixture_save):
    p = _party0(tmp_path, fixture_save, "gen4_diamond_tid-37473-d.sav",
                MonSpec(species=396, level=3, met_location=16))
    assert p.met_location_id == 16
