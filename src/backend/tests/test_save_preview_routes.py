"""Route suggestions and origin in the save-import preview."""
from __future__ import annotations

import pytest

from backend.api.save_import import parse_save_file
from backend.api.schemas import ParsedSavePreview
from tests import savegen
from tests.savegen import MonSpec

pytestmark = pytest.mark.savegen

EMERALD = "gen3_emerald_save.sav"


def _emerald_preview(tmp_path, fixture_save, specs, route_progress=None):
    sav = savegen.from_template(fixture_save(EMERALD))
    sav.clear_party()
    for i, spec in enumerate(specs):
        sav.add_party(spec, slot=i)
    data = sav.export(tmp_path / "e.sav")
    preview = parse_save_file(data, route_progress)
    ParsedSavePreview(**preview)  # the response model accepts it
    return preview, preview["pokemon"][: len(specs)]


@pytest.mark.fixtures
def test_route_101_wild_mon(tmp_path, fixture_save):
    _, (mon,) = _emerald_preview(tmp_path, fixture_save, [MonSpec(species=261, level=2, met_location=0x10)])
    assert mon["origin_kind"] == "wild"
    assert mon["route_suggestion"] == {"kind": "exact", "slugs": ["hoenn-route-101"],
                                       "chosen": "hoenn-route-101", "gift_label": None}
    assert mon["caught_on"] == "hoenn-route-101"
    assert mon["met_location_id"] == 0x10 and mon["save_key"].startswith("pid:")
    assert (mon["save_storage"], mon["save_box"], mon["save_slot"]) == ("party", None, 0)


@pytest.mark.fixtures
def test_evolved_starter_is_tagged_as_gift(tmp_path, fixture_save):
    _, (mon,) = _emerald_preview(tmp_path, fixture_save, [MonSpec(species=253, level=20, met_level=5,
                                                                  met_location=0x10)])
    assert mon["route_suggestion"]["gift_label"] == "Static: treecko"
    assert mon["caught_on"] == "hoenn-route-101"


@pytest.mark.fixtures
def test_hatched_mon_gets_no_route(tmp_path, fixture_save):
    _, (mon,) = _emerald_preview(tmp_path, fixture_save, [MonSpec(species=261, level=5, met_level=0,
                                                                  met_location=0x10)])
    assert mon["origin_kind"] == "egg"
    assert mon["route_suggestion"] is None and mon["caught_on"] is None


@pytest.mark.fixtures
def test_traded_in_mon(tmp_path, fixture_save):
    preview, (mon,) = _emerald_preview(tmp_path, fixture_save, [MonSpec(species=261, level=2, met_location=0x10,
                                                                        ot_is_player=False)])
    assert mon["origin_kind"] == "traded_in" and mon["route_suggestion"] is None


@pytest.mark.fixtures
def test_unmapped_id_in_summary(tmp_path, fixture_save):
    preview, (mon,) = _emerald_preview(tmp_path, fixture_save, [MonSpec(species=235, level=45, met_location=202)])
    assert mon["route_suggestion"]["kind"] == "unmapped" and mon["caught_on"] is None
    # Artisan Cave has no app route on purpose, so it is untracked, not unmapped.
    assert 202 in preview["route_summary"]["untracked_ids"]
    assert 202 not in preview["route_summary"]["unmapped_ids"]


@pytest.mark.fixtures
def test_one_to_many_picks_first_route_not_done(tmp_path, fixture_save):
    spec = [MonSpec(species=41, level=10, met_location=55)]  # Granite Cave
    _, (mon,) = _emerald_preview(tmp_path, fixture_save, spec)
    assert mon["route_suggestion"]["kind"] == "one_to_many"
    assert mon["caught_on"] == "granite-cave-1f"
    _, (mon,) = _emerald_preview(tmp_path, fixture_save, spec, route_progress=["granite-cave-1f"])
    assert mon["caught_on"] == "granite-cave-b1f"


@pytest.mark.fixtures
def test_progress_and_summary_counts(tmp_path, fixture_save):
    preview, _ = _emerald_preview(tmp_path, fixture_save, [
        MonSpec(species=261, level=2, met_location=0x10),
        MonSpec(species=41, level=10, met_location=55, pid=0x1111),
        MonSpec(species=235, level=45, met_location=202, pid=0x2222),
    ])
    s = preview["route_summary"]
    assert s["mapped"] >= 1 and s["ambiguous"] >= 1 and 202 in s["untracked_ids"]
    assert set(preview["progress"]) == {"badge_count", "tid", "sid"}
    assert preview["progress"]["badge_count"] == len(preview["badges"])


def test_gen1_has_no_route_and_unknown_origin(tmp_path):
    sav = savegen.blank("RD")
    sav.add_party(MonSpec(species=16, level=3))
    sav.add_box(MonSpec(species=19, level=2), box=0, slot=0)
    preview = parse_save_file(sav.export(tmp_path / "r.sav"))
    ParsedSavePreview(**preview)
    mon = preview["pokemon"][0]
    assert mon["route_suggestion"] is None and mon["origin_kind"] == "unknown"
    assert mon["save_key"].startswith("lc:dv:")
    assert preview["route_summary"]["unknown"] == len(preview["pokemon"])


def test_storage_is_normalized():
    from backend.api.save_import import _storage
    from pokesave.models import EVs, IVs, Pokemon

    zero = dict(hp=0, attack=0, defense=0, speed=0, sp_attack=0, sp_defense=0)
    def mon(loc):
        return Pokemon(species="x", species_id=1, level=1, moves=[], evs=EVs(**zero), ivs=IVs(**zero),
                       ot_name="A", ot_id=1, location=loc)
    assert [_storage(mon(l)) for l in ("party", "BOX 3", "Day-Care", "Battle Box")] == \
        ["party", "box", "daycare", "battle_box"]
