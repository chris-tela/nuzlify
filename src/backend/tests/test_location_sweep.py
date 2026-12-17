"""Exhaustive sweeps over every location ID and every species.

For each game, one generated save holds a Pokémon for every met-location ID
in that generation's table (and, Gen 4+, every egg-location ID), and another
holds every species. The app must read each one back with the ID that was
written, the same reading as PKHeX, and the table's name.

This proves the tables and parsers agree with each other and with PKHeX. It
does not prove they match the real game (plan limit L16).
"""
from __future__ import annotations

from pathlib import Path

import pytest

from pokesave.data.locations import location_name
from tests import app_parse, savegen
from tests.save_fixtures import fixture_path
from tests.savegen import MonSpec

pytestmark = [pytest.mark.savegen]

# version -> (template file or None for a blank save, generation)
GAMES = {
    "RD": (None, 1),
    "YW": (None, 1),
    "C": (None, 2),
    "R": ("gen3_ruby_save.sav", 3),
    "E": ("gen3_emerald_save.sav", 3),
    "FR": ("gen3_firered_save.sav", 3),
    "D": ("gen4_diamond_tid-37473-d.sav", 4),
    "Pt": ("gen4_platinum_tid-30403-pl.sav", 4),
    "HG": ("gen4_heartgold_heart-gold-tid-53135-hg.sav", 4),
    "B": (None, 5),
    "B2": (None, 5),
    "X": ("gen6_x_zapdos-file.sav", 6),
    "OR": ("gen6_omega-ruby_or-post-delta.sav", 6),
}
MAX_SPECIES = {1: 151, 2: 251, 3: 386, 4: 493, 5: 649, 6: 721}
FIRST_BOX = 1  # box 0 holds the filler Gen 1/2 saves need; keep the sweep out of it


def _start(version: str):
    template, gen = GAMES[version]
    if template:
        path = fixture_path(template)
        if not path.exists():
            pytest.skip(f"template missing: {path}")
        sav = savegen.from_template(path)
    else:
        sav = savegen.blank(version)
    if gen <= 2:
        sav.add_party(MonSpec(species=19, level=5))
        sav.add_box(MonSpec(species=19, level=5), box=0, slot=0)
    return sav, gen


def _fill(sav, specs: list[MonSpec]) -> dict[tuple[int, int], MonSpec]:
    """Write specs into consecutive box slots from FIRST_BOX; return where each went."""
    per_box = int(sav.raw.BoxSlotCount)
    capacity = (int(sav.raw.BoxCount) - FIRST_BOX) * per_box
    assert len(specs) <= capacity, f"{len(specs)} Pokémon don't fit in {capacity} slots"
    placed = {}
    for i, spec in enumerate(specs):
        box, slot = FIRST_BOX + i // per_box, i % per_box
        sav.add_box(spec, box=box, slot=slot)
        placed[(box, slot)] = spec
    return placed


def _read_back(tmp_path: Path, sav, placed):
    """Export, then return {(box, slot): (app Pokémon, PKHeX snapshot)} for every placed slot."""
    data = sav.export(tmp_path / "sweep.sav")
    app = {(m.box, m.slot): m for mons in app_parse.parse_bytes(data).boxes.values() for m in mons}
    oracle = {(m["box"], m["slot"]): m for mons in sav.snapshot()["boxes"].values() for m in mons}
    missing = [k for k in placed if k not in app]
    assert not missing, f"app lost {len(missing)} Pokémon, first at box/slot {missing[:5]}"
    return {k: (app[k], oracle[k]) for k in placed}


def _location_ids(gen: int) -> list[int]:
    from pokesave.data import locations

    return sorted(getattr(locations, f"GEN{gen}_LOCATIONS"))


def _expected_name(gen: int, loc: int, app_value: str | None) -> bool:
    # A met location of 0 means "none" in every generation; parsers may leave
    # the display string empty for it.
    if loc == 0:
        return app_value in (None, location_name(gen, 0))
    return app_value == location_name(gen, loc)


@pytest.mark.parametrize("version", [v for v, (_, g) in GAMES.items() if g >= 2])
def test_every_met_location_round_trips(tmp_path, version):
    sav, gen = _start(version)
    specs = [
        MonSpec(species=19, level=10, met_location=loc, met_level=5, pid=0x10000 + i)
        for i, loc in enumerate(_location_ids(gen))
    ]
    results = _read_back(tmp_path, sav, _fill(sav, specs))

    wrong_id, wrong_oracle, wrong_name = [], [], []
    for (box, slot), (app, oracle) in results.items():
        spec = specs[(box - FIRST_BOX) * int(sav.raw.BoxSlotCount) + slot]
        if app.met_location_id != spec.met_location:
            wrong_id.append((spec.met_location, app.met_location_id))
        if app.met_location_id != oracle["met_location"]:
            wrong_oracle.append((spec.met_location, app.met_location_id, oracle["met_location"]))
        if not _expected_name(gen, spec.met_location, app.met_location):
            wrong_name.append((spec.met_location, app.met_location, location_name(gen, spec.met_location)))
    assert not wrong_id, f"{len(wrong_id)} IDs changed (written, read): {wrong_id[:8]}"
    assert not wrong_oracle, f"{len(wrong_oracle)} disagree with PKHeX (written, app, PKHeX): {wrong_oracle[:8]}"
    assert not wrong_name, f"{len(wrong_name)} names wrong (id, app, table): {wrong_name[:8]}"


@pytest.mark.parametrize("version", [v for v, (_, g) in GAMES.items() if g >= 4])
def test_every_egg_location_round_trips(tmp_path, version):
    sav, gen = _start(version)
    hatch = {4: 182, 5: 64, 6: 38}[gen]  # an ordinary place to have hatched
    specs = [
        MonSpec(species=19, level=1, met_location=hatch, egg_location=loc, met_level=1, pid=0x20000 + i)
        for i, loc in enumerate(_location_ids(gen))
        if loc != 0
    ]
    results = _read_back(tmp_path, sav, _fill(sav, specs))
    wrong = []
    for (box, slot), (app, oracle) in results.items():
        spec = specs[(box - FIRST_BOX) * int(sav.raw.BoxSlotCount) + slot]
        if not (app.egg_location_id == spec.egg_location == oracle["egg_location"]):
            wrong.append((spec.egg_location, app.egg_location_id, oracle["egg_location"]))
    assert not wrong, f"{len(wrong)} egg locations wrong (written, app, PKHeX): {wrong[:8]}"


@pytest.mark.parametrize("version", list(GAMES))
def test_every_species_round_trips(tmp_path, version):
    sav, gen = _start(version)
    specs = [MonSpec(species=s, level=50, pid=0x30000 + s) for s in range(1, MAX_SPECIES[gen] + 1)]
    results = _read_back(tmp_path, sav, _fill(sav, specs))
    wrong = []
    for (box, slot), (app, oracle) in results.items():
        spec = specs[(box - FIRST_BOX) * int(sav.raw.BoxSlotCount) + slot]
        if (app.species_id, app.level) != (spec.species, oracle["level"]) or oracle["species"] != spec.species:
            wrong.append((spec.species, app.species_id, app.level, oracle["level"]))
    assert not wrong, f"{len(wrong)} species wrong (written, app species, app level, PKHeX level): {wrong[:8]}"
