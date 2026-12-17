"""Save files are read by content, not by name; every sample parses or fails
cleanly (plan Phase G, Tasks 26-27).

* The upload endpoint gives the same preview whatever the file is called
  (3DS tools export "main" with no extension; emulators use .srm, .sa1...).
* Every file under pokemon-saves/, with any name and in any folder, either
  parses or is rejected with a ValueError (shown to the user as a message).
  Dropping a new format's sample into pokemon-saves/ tests it automatically.
* Junk files of the right size are rejected, never crash the parser.
"""
from __future__ import annotations

import random

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from tests.save_fixtures import SAVES_DIR, fixture_path

# One real save per generation.
SAMPLES = [
    "gen1_red_save.sav",
    "gen2_crystal_save.sav",
    "gen3_emerald_save.sav",
    "gen4_platinum_first-save.sav",
    "gen5_black-2_save.sav",
    "gen6_x_zapdos-file.sav",
]
NAMES = ["main", "game.srm", "game.sa1", "game.dat", "game.bin", "game.SAV", "save"]
# Sizes the detector accepts (Gen 1/2, Gen 3, Gen 4/5, X/Y, ORAS, DS dumps).
KNOWN_SIZES = [0x8000, 0x10000, 0x20000, 0x80000, 0x100000, 0x65600, 0x76000]


@pytest.fixture(scope="module")
def client():
    from backend.api.dependencies import get_current_user, get_db
    from backend.api.routers import save_import

    app = FastAPI()
    app.include_router(save_import.router, prefix="/api/game-files")
    app.dependency_overrides[get_current_user] = lambda: object()
    # parse-save without a game file only reads the version's route order (to
    # sort inferred routes); a database with no versions leaves them unsorted.
    app.dependency_overrides[get_db] = lambda: _NoVersions()
    return TestClient(app)


class _NoVersions:
    def query(self, *_):
        return self

    def filter(self, *_):
        return self

    def first(self):
        return None

    def all(self):
        return []


def _existing(name: str):
    path = fixture_path(name)
    if not path.exists():
        pytest.skip(f"{name} not in pokemon-saves/")
    return path


@pytest.mark.fixtures
@pytest.mark.parametrize("sample", SAMPLES)
def test_parse_does_not_depend_on_file_name(client, sample):
    data = _existing(sample).read_bytes()
    baseline = client.post("/api/game-files/parse-save", files={"file": (sample, data)})
    assert baseline.status_code == 200, baseline.text
    for name in NAMES:
        resp = client.post("/api/game-files/parse-save", files={"file": (name, data)})
        assert resp.status_code == 200, f"{name}: {resp.text}"
        assert resp.json() == baseline.json(), f"{name} parsed differently"


def _every_sample_file():
    if not SAVES_DIR.exists():
        return []
    return sorted(p for p in SAVES_DIR.rglob("*") if p.is_file() and p.suffix.lower() not in {".txt", ".md"})


@pytest.mark.fixtures
@pytest.mark.parametrize("path", _every_sample_file(), ids=lambda p: p.name)
def test_every_sample_parses_or_fails_cleanly(path):
    from backend.api.save_import import parse_save_file

    try:
        preview = parse_save_file(path.read_bytes())
    except ValueError as e:
        assert str(e), "rejections must say why"
        return
    assert preview["generation"] in range(1, 8)
    assert preview["compatible_versions"]


@pytest.mark.parametrize("size", KNOWN_SIZES, ids=hex)
def test_junk_of_a_save_size_is_rejected_cleanly(size):
    from backend.api.save_import import parse_save_file

    rng = random.Random(size)
    for junk in (bytes(size), b"\xff" * size, bytes(rng.getrandbits(8) for _ in range(size))):
        try:
            parse_save_file(junk)
        except ValueError:
            continue
        # A blank buffer can pass detection for some sizes; it must still not
        # produce Pokémon out of nothing.
        assert parse_save_file(junk)["pokemon"] == []


def test_empty_upload_is_rejected(client):
    resp = client.post("/api/game-files/parse-save", files={"file": ("main", b"")})
    assert resp.status_code == 400 and "empty" in resp.json()["detail"].lower()
