"""Property-based round trip of single Pokémon records.

Hypothesis draws a Pokémon, PKHeX writes it to box 1 slot 0, and the app's
parser must read back the same species, level, PID, EC and met location.

The property tests take a few minutes, so they're marked slow and only run
with POKESAVE_RUN_SLOW=1.
"""
from __future__ import annotations

import pytest
from hypothesis import HealthCheck, example, given, settings
from hypothesis import strategies as st

from pokesave.data.locations import GEN3_LOCATIONS, GEN4_LOCATIONS, GEN5_LOCATIONS, GEN6_LOCATIONS
from tests import app_parse, savegen
from tests.save_fixtures import fixture_path
from tests.savegen import MonSpec

# version -> (template file or None for a blank save, max species, location table)
CASES = {
    "E": ("gen3_emerald_save.sav", 386, GEN3_LOCATIONS),
    "HG": ("gen4_heartgold_heart-gold-tid-53135-hg.sav", 493, GEN4_LOCATIONS),
    "B2": (None, 649, GEN5_LOCATIONS),
    "X": ("gen6_x_zapdos-file.sav", 721, GEN6_LOCATIONS),
}

u32 = st.integers(min_value=0, max_value=0xFFFFFFFF)


def _mon(max_species: int, locations: dict[int, str]):
    return st.builds(
        MonSpec,
        species=st.integers(min_value=1, max_value=max_species),
        level=st.integers(min_value=1, max_value=100),
        met_location=st.sampled_from(sorted(locations)),
        pid=u32,
        ec=u32,
    )


def _round_trip(tmp_path, version: str, spec: MonSpec):
    template, _, _ = CASES[version]
    if template:
        path = fixture_path(template)
        if not path.exists():
            pytest.skip(f"template missing: {path}")
        sav = savegen.from_template(path)
    else:
        sav = savegen.blank(version)
    sav.add_box(spec, box=1, slot=0)
    expected = next(m for m in sav.snapshot()["boxes"][1] if m["slot"] == 0)
    data = sav.export(tmp_path / f"{version}.sav")
    save = app_parse.parse_bytes(data)
    got = [m for mons in save.boxes.values() for m in mons if m.box == 1 and m.slot == 0]
    assert len(got) == 1, f"app found {len(got)} Pokémon in box 1 slot 0"
    p = got[0]
    assert (p.species_id, p.level) == (expected["species"], expected["level"])
    assert p.pid == expected["pid"]
    assert p.encryption_constant == expected["ec"]
    assert p.met_location_id == expected["met_location"]


def _make(version: str):
    _, max_species, locations = CASES[version]

    @pytest.mark.savegen
    @pytest.mark.fixtures
    @pytest.mark.slow
    @settings(max_examples=200, deadline=None, suppress_health_check=[HealthCheck.function_scoped_fixture])
    @given(spec=_mon(max_species, locations))
    @example(spec=MonSpec(species=1, level=1, pid=0, ec=0))  # PID 0 was read as an empty slot (Gen 3)
    def test(tmp_path, spec):
        _round_trip(tmp_path, version, spec)

    test.__name__ = f"test_pkm_round_trip_{version}"
    return test


@pytest.mark.savegen
@pytest.mark.fixtures
@pytest.mark.parametrize("version", list(CASES))
def test_pid_zero_is_a_real_pokemon(tmp_path, version):
    # Fast regression for the case Hypothesis found; runs without POKESAVE_RUN_SLOW.
    _round_trip(tmp_path, version, MonSpec(species=25, level=12, met_location=0, pid=0, ec=0))


test_pkm_round_trip_E = _make("E")
test_pkm_round_trip_HG = _make("HG")
test_pkm_round_trip_B2 = _make("B2")
test_pkm_round_trip_X = _make("X")
