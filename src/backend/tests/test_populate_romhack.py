"""Tests for the generic rom hack loader (src/backend/populate_romhack.py).

The fixtures are the template's examples/ folder, so they run without private
data. The pure helpers run everywhere; the loads need a Postgres server (see
tests/pg.py) and are skipped without one.
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path
from types import SimpleNamespace

import pytest
from sqlalchemy.orm import sessionmaker

import populate_romhack as loader
from db.models import Generation, Gym, Route, Trainer, Version
from tests import pg

TEMPLATE = Path(__file__).resolve().parents[2] / "data" / "rom_hacks" / "_template"


def _example_hack(tmp_path: Path, **meta_changes) -> Path:
    hack = tmp_path / "pokemon_example_hack"
    hack.mkdir()
    meta = json.loads((TEMPLATE / "meta.json").read_text(encoding="utf-8"))
    meta.update(meta_changes)
    (hack / "meta.json").write_text(json.dumps(meta), encoding="utf-8")
    shutil.copytree(TEMPLATE / "examples", hack, dirs_exist_ok=True)
    return hack


def _edit(path: Path, change) -> None:
    data = json.loads(path.read_text(encoding="utf-8"))
    change(data)
    path.write_text(json.dumps(data), encoding="utf-8")


# Pure helpers

def test_reads_the_template_examples(tmp_path):
    hack = loader.read_hack(_example_hack(tmp_path))
    assert hack.slugs == ["example-hack"]
    assert hack.region_name == "hoenn"
    assert hack.stats_generation == 8
    assert len(hack.trainers) == 2 and len(hack.gyms) == 1 and len(hack.specials) == 1


def test_region_name_defaults_to_the_first_word_of_region(tmp_path):
    hack = loader.read_hack(_example_hack(tmp_path, region="Johto & Kanto"))
    assert hack.region_name == "johto"
    hack.meta["region_name"] = "kanto"
    assert hack.region_name == "kanto"


def test_trainer_stats_generation_can_be_turned_off(tmp_path):
    hack = loader.read_hack(_example_hack(tmp_path, loader={"trainer_stats_generation": None}))
    assert hack.stats_generation is None


def test_pokemon_pool_lists_starters_first(tmp_path):
    hack = loader.read_hack(_example_hack(tmp_path))
    assert loader.pokemon_pool(hack) == ["treecko", "torchic", "mudkip", "lotad", "wurmple", "zigzagoon"]


def test_special_encounters_become_route_rows(tmp_path):
    hack = loader.read_hack(_example_hack(tmp_path))
    rows = loader.build_special_rows(hack, "example-hack")
    assert list(rows) == ["littleroot town"]
    (row,) = rows["littleroot town"]
    assert row[0] == {"name": "treecko"}
    assert row[1] == {"min_level": 5} and row[2] == {"max_level": 5}
    assert row[5][0]["method"] == "gift"


def test_merge_keeps_one_row_per_species():
    wild = [[{"name": "zigzagoon"}, {"min_level": 3}, {"max_level": 4}, {}, {},
             [{"method": "walk", "rates": {"default": 50}}]]]
    special = [[{"name": "zigzagoon"}, {"min_level": 2}, {"max_level": 10}, {}, {},
                [{"method": "gift", "rates": {"default": 100}}]]]
    (row,) = loader.merge_route_data(wild, special)
    assert row[1]["min_level"] == 2 and row[2]["max_level"] == 10
    assert [m["method"] for m in row[5]] == ["walk", "gift"]


def test_two_slug_hacks_split_encounters_by_game():
    rows = [
        [{"name": "a"}, {}, {}, {"game_name": "hack-black"}, {}, []],
        [{"name": "b"}, {}, {}, {"game_name": "hack-white"}, {}, []],
        [{"name": "c"}, {}, {}, {"game_name": "hack-black / hack-white"}, {}, []],
    ]
    slugs = ["hack-black", "hack-white"]
    kept = loader.filter_route_data(rows, "hack-white", slugs)
    assert [r[0]["name"] for r in kept] == ["b", "c"]
    assert all(r[3] == {"game_name": "hack-white"} for r in kept)
    # One slug: the data is stored as the parser wrote it.
    assert loader.filter_route_data(rows, "hack-black", ["hack-black"]) is rows


def test_level_caps_mark_their_fights_as_bosses(tmp_path):
    hack = loader.read_hack(_example_hack(tmp_path))
    assert loader.boss_battles(hack) == {2}  # Roxanne, from meta.json level_caps
    hack.meta["level_caps"] = [["Leader Roxanne", 15]]  # the older pair form names no fight
    assert loader.boss_battles(hack) == set()


def test_parent_is_the_longest_known_prefix():
    names = {"route 5", "route 5 north", "celadon city"}
    assert loader._parent_of("route 5 north gate", names) == "route 5 north"
    assert loader._parent_of("celadon city gym", names) == "celadon city"
    assert loader._parent_of("viridian forest", names) == ""


def test_refuses_a_remote_database():
    remote = SimpleNamespace(get_bind=lambda: SimpleNamespace(url=SimpleNamespace(host="db.example.com")))
    with pytest.raises(loader.LoadError, match="non-local"):
        loader._require_local(remote)


def test_resolve_hack_dir_takes_a_folder_name(tmp_path):
    assert loader.resolve_hack_dir("pokemon_run_and_bun").name == "pokemon_run_and_bun"
    assert loader.resolve_hack_dir(str(tmp_path)) == tmp_path.resolve()
    with pytest.raises(loader.LoadError):
        loader.resolve_hack_dir("pokemon_no_such_hack")


# Loads (need Postgres)

needs_db = pytest.mark.skipif(pg.unavailable_reason() is not None, reason=pg.unavailable_reason() or "")


@pytest.fixture(scope="module")
def engine():
    if pg.unavailable_reason():
        pytest.skip(pg.unavailable_reason())
    with pg.scratch_database() as eng:
        yield eng


@pytest.fixture
def db(engine):
    session = sessionmaker(bind=engine)()
    yield session
    session.rollback()
    # Leave the next test a database without any example hack.
    for slug in ("example-hack", "example-black", "example-white"):
        for gym in session.query(Gym).filter(Gym.game_name == slug):
            session.delete(gym)
        session.query(Trainer).filter(Trainer.game_names.any(slug)).delete(synchronize_session=False)
        for version in session.query(Version).filter(Version.version_name == slug).all():
            session.query(Route).filter(Route.version_id == version.version_id).delete()
            gen_id = version.generation_id
            session.delete(version)
            session.flush()
            if session.query(Version).filter(Version.generation_id == gen_id).count() == 0:
                session.query(Generation).filter(Generation.generation_id == gen_id).delete()
    session.commit()
    session.close()


def _rows(db, slug: str):
    version = db.query(Version).filter(Version.version_name == slug).one()
    generation = db.query(Generation).filter(Generation.generation_id == version.generation_id).one()
    routes = {r.name: r for r in db.query(Route).filter(Route.version_id == version.version_id)}
    trainers = {t.trainer_name: t for t in db.query(Trainer).filter(Trainer.game_names.any(slug))}
    gyms = db.query(Gym).filter(Gym.game_name == slug).all()
    return version, generation, routes, trainers, gyms


@needs_db
def test_loads_the_template_examples_with_local_ids(db, tmp_path, capsys):
    ids = loader.populate(db, _example_hack(tmp_path))
    version, generation, routes, trainers, gyms = _rows(db, "example-hack")

    assert ids.generation_id >= loader.LOCAL_ID_BASE and ids.region_id >= loader.LOCAL_ID_BASE
    assert version.version_id >= loader.LOCAL_ID_BASE
    assert "local IDs picked" in capsys.readouterr().out

    assert generation.pokemon == ["treecko", "torchic", "mudkip"]
    assert generation.region_name == "hoenn" and generation.version_groups == ["example-hack"]
    assert generation.regional_cities == ["Littleroot Town", "Rustboro City"]
    assert version.locations_ordered == ["littleroot town", "route 101", "route 102", "rustboro city"]
    assert version.pokemon_pool[:3] == ["treecko", "torchic", "mudkip"]

    # Two wild areas plus Littleroot, which only has the starter gift.
    assert set(routes) == {"route 101", "route 102", "littleroot town"}
    assert [row[0]["name"] for row in routes["littleroot town"].data] == ["treecko"]
    assert [m["method"] for m in routes["route 102"].data[0][5]] == ["walk", "surf"]

    calvin, roxanne = trainers["Calvin"], trainers["Roxanne"]
    assert calvin.route_id == routes["route 102"].id
    assert not calvin.is_boss and not calvin.is_important
    assert roxanne.is_important and roxanne.is_boss  # gym leader; capped in meta.json
    assert [p["poke_id"] for p in roxanne.pokemon] == [74, 299]  # stats came from all_pokemon
    assert all(p["stats"]["hp"] for p in roxanne.pokemon)
    assert roxanne.pokemon[0]["nature"] == "Adamant"

    (gym,) = gyms
    assert gym.trainer_id == roxanne.id and gym.gym_number == 1
    assert gym.badge_path == "data/badges/emerald_1.webp"
    assert [p["name"] for p in gym.pokemon] == ["Geodude", "Nosepass"]


@needs_db
def test_rerun_replaces_rows_and_keeps_ids(db, tmp_path):
    hack = _example_hack(tmp_path)
    first = loader.populate(db, hack)
    second = loader.populate(db, hack)
    assert (second.generation_id, second.region_id, second.version_ids) == \
        (first.generation_id, first.region_id, first.version_ids)
    _, _, routes, trainers, gyms = _rows(db, "example-hack")
    assert len(routes) == 3 and len(trainers) == 2 and len(gyms) == 1


@needs_db
def test_maintainer_ids_replace_local_ones(db, tmp_path):
    hack = _example_hack(tmp_path)
    loader.populate(db, hack)
    _edit(hack / "meta.json", lambda m: m.update(generation_id=880, region_id=881, version_id=882))
    ids = loader.populate(db, hack)
    assert (ids.generation_id, ids.region_id, ids.version_ids, ids.auto) == (880, 881, {"example-hack": 882}, [])
    assert db.query(Version).filter(Version.version_name == "example-hack").one().version_id == 882
    assert db.query(Generation).filter(Generation.generation_id >= loader.LOCAL_ID_BASE).count() == 0


@needs_db
def test_validation_errors_stop_the_load(db, tmp_path):
    hack = _example_hack(tmp_path)
    _edit(hack / "trainers" / "trainers.json",
          lambda d: d["trainers"][0]["pokemon"][0].update(lookup_name="zigzagon"))
    with pytest.raises(loader.LoadError, match="validation error"):
        loader.populate(db, hack)
    assert db.query(Version).filter(Version.version_name == "example-hack").count() == 0


@needs_db
def test_two_slug_hack_gets_a_version_per_slug(db, tmp_path):
    hack = _example_hack(tmp_path, slugs=["example-black", "example-white"])
    _edit(hack / "meta.json", lambda m: m.pop("slug"))
    _edit(hack / "locations" / "location_encounters.json",
          lambda d: d["routes"][0]["data"][1][3].update(game_name="example-white"))
    _edit(hack / "trainers" / "trainers.json",
          lambda d: d["trainers"][0].update(game_names=["example-black"]))
    ids = loader.populate(db, hack)
    assert len(set(ids.version_ids.values())) == 2

    _, generation, black_routes, black_trainers, black_gyms = _rows(db, "example-black")
    _, _, white_routes, white_trainers, white_gyms = _rows(db, "example-white")
    assert generation.version_groups == ["example-black", "example-white"]
    assert [r[0]["name"] for r in black_routes["route 101"].data] == ["zigzagoon"]
    assert [r[0]["name"] for r in white_routes["route 101"].data] == ["zigzagoon", "wurmple"]
    assert set(black_trainers) == {"Calvin", "Roxanne"} and set(white_trainers) == {"Roxanne"}
    assert len(black_gyms) == len(white_gyms) == 1


@needs_db
def test_a_fights_own_tag_is_stored(db, tmp_path):
    hack_dir = _example_hack(tmp_path)
    path = hack_dir / "trainers" / "trainers.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    next(t for t in data["trainers"] if t["trainer_name"] == "Calvin")["importance"] = "sidequest"
    path.write_text(json.dumps(data), encoding="utf-8")
    loader.populate(db, hack_dir)
    calvin = _rows(db, "example-hack")[3]["Calvin"]
    assert calvin.importance_reason == "sidequest" and calvin.is_important and not calvin.is_boss
