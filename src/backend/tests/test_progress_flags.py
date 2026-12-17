"""Event flags and defeated trainers read from the save.

PKHeX is the oracle: savegen sets flags through PKHeX, and the app's reading
of the exported file must match PKHeX's reading of it, flag for flag.
"""
from __future__ import annotations

import random

import pytest

from pokesave.progress import defeated_trainer_ids, flag_set
from tests import app_parse, savegen
from tests.savegen import MonSpec

# (label, blank version or template file under pokemon-saves/)
CASES = [
    ("RD", "blank", "RD"),
    ("GD", "blank", "GD"),
    ("C", "blank", "C"),
    ("E", "template", "gen3/gen3_emerald_save.sav"),
    ("R", "template", "gen3/gen3_ruby_save.sav"),
    ("FR", "template", "gen3/gen3_firered_save.sav"),
    ("D", "template", "gen4/gen4_diamond_regional-living.sav"),
    ("Pt", "template", "gen4/gen4_platinum_first-save.sav"),
    ("HG", "template", "gen4/gen4_soulsilver_save.sav"),
    ("X", "template", "gen6/gen6_x_zapdos-file.sav"),
    ("OR", "template", "gen6/gen6_omega-ruby_or-post-delta.sav"),
]


def _make(kind: str, arg: str, fixture_save):
    if kind == "blank":
        sav = savegen.blank(arg)
        # Gen 1/2 blanks need a party and a current-box Pokémon to export.
        sav.add_party(MonSpec(species=16, level=3))
        sav.add_box(MonSpec(species=19, level=3), 0, 0)
        return sav
    gen, name = arg.split("/")
    return savegen.from_template(fixture_save(name))


@pytest.mark.savegen
@pytest.mark.parametrize("label,kind,arg", CASES, ids=[c[0] for c in CASES])
def test_flag_offsets_match_pkhex(label, kind, arg, tmp_path, request):
    if kind == "template":
        request.applymarker(pytest.mark.fixtures)
        fixture_save = request.getfixturevalue("fixture_save")
    else:
        fixture_save = None
    sav = _make(kind, arg, fixture_save)
    rng = random.Random(label)
    flips = rng.sample(range(sav.flag_count), 20)
    for n in flips:
        sav.set_flag(n, not sav.get_flag(n))
    path = tmp_path / f"{label}.sav"
    sav.export(path)

    app = app_parse.parse(path)
    assert app.event_flags is not None
    oracle = savegen.from_template(path)
    mismatched = [n for n in range(oracle.flag_count) if flag_set(app, n) != oracle.get_flag(n)]
    assert mismatched == []


@pytest.mark.savegen
@pytest.mark.fixtures
def test_emerald_defeated_trainer(tmp_path, fixture_save):
    sav = savegen.from_template(fixture_save("gen3_emerald_save.sav"))
    sav.set_flag(0x500 + 318)
    sav.export(tmp_path / "e.sav")
    assert 318 in defeated_trainer_ids(app_parse.parse(tmp_path / "e.sav"))


@pytest.mark.savegen
@pytest.mark.fixtures
def test_hgss_defeated_trainer(tmp_path, fixture_save):
    sav = savegen.from_template(fixture_save("gen4_soulsilver_save.sav"))
    sav.set_flag(0x550 + 1)
    sav.export(tmp_path / "h.sav")
    assert 1 in defeated_trainer_ids(app_parse.parse(tmp_path / "h.sav"))


@pytest.mark.savegen
def test_b2_has_no_trainer_flags(tmp_path):
    """Gen 5's trainer flag base isn't documented, so there is no answer."""
    sav = savegen.blank("B2")
    sav.add_party(MonSpec(species=495, level=5))
    sav.export(tmp_path / "b2.sav")
    save = app_parse.parse(tmp_path / "b2.sav")
    assert save.event_flags is None
    assert defeated_trainer_ids(save) is None


@pytest.mark.savegen
@pytest.mark.fixtures
def test_diamond_pearl_trainers_disabled_until_verified(tmp_path, fixture_save):
    """DP's base (0x550) is inferred from Platinum, not confirmed."""
    sav = savegen.from_template(fixture_save("gen4_diamond_regional-living.sav"))
    sav.export(tmp_path / "d.sav")
    save = app_parse.parse(tmp_path / "d.sav")
    assert save.event_flags is not None
    assert defeated_trainer_ids(save) is None


def test_event_flags_not_serialized():
    from pokesave.models import SaveFile, Trainer

    trainer = Trainer.model_construct(name="A", id=1, money=0, badges=[], pokedex_owned=0, pokedex_seen=0)
    save = SaveFile(generation=3, game="Emerald", trainer=trainer, party=[], boxes={}, bag={},
                    event_flags=b"\x01")
    assert "event_flags" not in save.model_dump()
    assert "event_flags" not in save.model_dump_json()
