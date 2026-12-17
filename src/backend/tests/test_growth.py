"""Boxed Pokémon levels come from each species' growth rate."""
import pytest

from pokesave.data.growth import CURVE_NAMES, EXP_TABLE, level_from_exp
from tests import app_parse, savegen
from tests.savegen import MonSpec


@pytest.mark.parametrize(
    "curve,exp_at_100",
    [
        ("erratic", 600_000),
        ("fast", 800_000),
        ("medium-fast", 1_000_000),
        ("medium-slow", 1_059_860),
        ("slow", 1_250_000),
        ("fluctuating", 1_640_000),
    ],
)
def test_curve_level_100(curve, exp_at_100):
    (g,) = [g for g, name in CURVE_NAMES.items() if name == curve]
    assert EXP_TABLE[g][99] == exp_at_100


def test_level_boundaries():
    # Dratini (147) is on the slow curve: exactly the level-37 threshold is 37.
    (slow,) = [g for g, n in CURVE_NAMES.items() if n == "slow"]
    at_37 = EXP_TABLE[slow][36]
    assert level_from_exp(147, at_37) == 37
    assert level_from_exp(147, at_37 - 1) == 36
    assert level_from_exp(147, 10**9) == 100


# Dratini (slow) and Bulbasaur (medium-slow), both off the medium-fast curve.
SPECIES = [(147, 37), (1, 23)]


@pytest.mark.savegen
@pytest.mark.parametrize(
    "version,template",
    [
        ("E", "gen3_emerald_save.sav"),
        ("HG", "gen4_heartgold_heart-gold-tid-53135-hg.sav"),
        ("B2", None),
        ("X", "gen6_x_zapdos-file.sav"),
    ],
)
def test_boxed_level_matches_pkhex(tmp_path, fixture_save, version, template):
    sav = savegen.from_template(fixture_save(template)) if template else savegen.blank(version)
    for slot, (species, level) in enumerate(SPECIES):
        sav.add_box(MonSpec(species=species, level=level, pid=0x100 + slot), box=1, slot=slot)
    sav.export(tmp_path / "s.sav")
    save = app_parse.parse(tmp_path / "s.sav")
    got = {(m.species_id, m.level) for m in save.boxes.get(next(k for k in save.boxes if save.boxes[k] and save.boxes[k][0].box == 1), [])}
    assert got == set(SPECIES)
