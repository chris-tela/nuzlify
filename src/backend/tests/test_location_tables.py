"""Location name tables match PKHeX."""
import pytest

from pokesave.data.locations import location_name
from tests import app_parse
from tests.save_fixtures import all_fixture_saves


@pytest.mark.parametrize(
    "gen,loc,name",
    [
        (2, 2, "Route 29"),
        (3, 0x10, "Route 101"),
        (4, 16, "Route 201"),
        (4, 149, "Route 1"),
        (4, 177, "Route 29"),
        (4, 3002, "Faraway place"),
        (4, 221, "Victory Road (HG/SS)"),
        (5, 30001, "Poké Transfer"),
        (6, 8, "Route 1 (Vaniville Pathway)"),
        (6, 204, "Route 101"),
    ],
)
def test_location_name(gen, loc, name):
    assert location_name(gen, loc) == name


def test_unknown_id_falls_back():
    assert location_name(4, 999) == "Location #999"


# IDs that PKHeX itself leaves unnamed for these saves: Gen 4 "Crown" event
# Pokémon carried through Gen 5 into Gen 6 keep Gen 5's 30012/30013, which the
# Gen 6 table doesn't define.
PKHEX_UNNAMED = {(6, 30012), (6, 30013)}


@pytest.mark.fixtures
def test_no_unresolved_ids_in_fixtures():
    unresolved = set()
    for path in all_fixture_saves():
        try:
            save = app_parse.parse(path)
        except ValueError:
            continue  # files detection can't identify yet
        for p in save.party + [m for mons in save.boxes.values() for m in mons]:
            if (save.generation, p.met_location_id) in PKHEX_UNNAMED:
                continue
            if p.met_location_id and p.met_location and p.met_location.startswith("Location"):
                unresolved.add((save.generation, p.met_location_id, path.name))
    assert not unresolved, sorted(unresolved)[:20]


@pytest.mark.savegen
@pytest.mark.fixtures
def test_gen6_names_gen5_origin_with_gen5_table(tmp_path, fixture_save):
    from tests import savegen
    from tests.savegen import MonSpec

    sav = savegen.from_template(fixture_save("gen6_x_zapdos-file.sav"))
    sav.add_party(MonSpec(species=504, level=3, met_location=17))
    pk = sav.raw.GetPartySlotAtIndex(0)
    pk.Version = savegen.load_pkhex().GameVersion.B2
    pk.RefreshChecksum()
    sav.raw.SetPartySlotAtIndex(pk, 0)
    sav.export(tmp_path / "x.sav")
    p = app_parse.parse(tmp_path / "x.sav").party[0]
    assert p.met_location == location_name(5, 17)
