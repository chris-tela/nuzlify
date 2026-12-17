"""The optional daily cap on distinct games per client (api/daily_game_cap.py).

The database path runs on SQLite files here: the cap only uses portable
SQLAlchemy (insert, ordered select, delete), so two DailyGameCap instances on
one database file behave like two uvicorn workers sharing Postgres.
"""
from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, inspect
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import sessionmaker

from backend.api import daily_game_cap
from backend.api.daily_game_cap import DailyGameCap, game_key, seconds_until_next_utc_day
from backend.api.dependencies import get_db
from backend.api.routers import gyms, routes, trainers
from backend.db import models

DAY = date(2026, 12, 15)


@pytest.fixture
def session_factory(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'cap.db'}")
    yield sessionmaker(bind=engine)
    engine.dispose()


def _rows(session_factory):
    with session_factory() as session:
        return session.query(models.DataGameAccess).order_by(models.DataGameAccess.id).all()


def _failing_factory():
    raise AssertionError("the database must not be touched")


# Game keys

def test_game_key_spellings_of_one_game_match():
    assert game_key("omega-ruby") == game_key("Omega Ruby") == game_key(" omega  ruby ")
    assert game_key("xy") == game_key("x-y")
    assert game_key("platinum") != game_key("diamond")


def test_retry_after_counts_to_the_next_utc_midnight():
    assert seconds_until_next_utc_day(datetime(2026, 12, 15, 23, 59, 30, tzinfo=timezone.utc)) == 30
    assert seconds_until_next_utc_day(datetime(2026, 12, 15, 0, 0, tzinfo=timezone.utc)) == 86400
    assert seconds_until_next_utc_day(datetime(2026, 12, 15, 23, 59, 59, 999000, tzinfo=timezone.utc)) == 1


# DailyGameCap

def test_caps_distinct_games_and_always_allows_repeats(session_factory):
    cap = DailyGameCap(session_factory)
    assert cap.allows("1.1.1.1", "platinum", 2, DAY)
    assert cap.allows("1.1.1.1", "emerald", 2, DAY)
    assert not cap.allows("1.1.1.1", "crystal", 2, DAY)
    assert cap.allows("1.1.1.1", "platinum", 2, DAY)
    assert cap.allows("1.1.1.1", "emerald", 2, DAY)
    assert not cap.allows("1.1.1.1", "crystal", 2, DAY)
    # A refused game is not stored, so it can't crowd out anything later.
    assert [row.game for row in _rows(session_factory)] == ["platinum", "emerald"]


def test_clients_are_counted_separately(session_factory):
    cap = DailyGameCap(session_factory)
    assert cap.allows("1.1.1.1", "platinum", 1, DAY)
    assert not cap.allows("1.1.1.1", "emerald", 1, DAY)
    assert cap.allows("2.2.2.2", "emerald", 1, DAY)


def test_repeats_are_served_from_memory(session_factory):
    cap = DailyGameCap(session_factory)
    assert cap.allows("1.1.1.1", "platinum", 1, DAY)
    assert not cap.allows("1.1.1.1", "emerald", 1, DAY)
    cap._session_factory = _failing_factory
    assert cap.allows("1.1.1.1", "platinum", 1, DAY)
    assert not cap.allows("1.1.1.1", "emerald", 1, DAY)


def test_a_new_utc_day_starts_a_new_allowance(session_factory):
    cap = DailyGameCap(session_factory)
    assert cap.allows("1.1.1.1", "platinum", 1, DAY)
    assert not cap.allows("1.1.1.1", "emerald", 1, DAY)
    tomorrow = DAY + timedelta(days=1)
    assert cap.allows("1.1.1.1", "emerald", 1, tomorrow)
    assert not cap.allows("1.1.1.1", "platinum", 1, tomorrow)


def test_rows_older_than_the_retention_are_deleted(session_factory):
    cap = DailyGameCap(session_factory)
    cap.allows("1.1.1.1", "platinum", 3, DAY)
    cap.allows("1.1.1.1", "platinum", 3, DAY + timedelta(days=1))
    assert len(_rows(session_factory)) == 2
    cap.allows("1.1.1.1", "platinum", 3, DAY + timedelta(days=daily_game_cap.RETAIN_DAYS + 1))
    assert sorted(row.day for row in _rows(session_factory)) == [
        DAY + timedelta(days=1),
        DAY + timedelta(days=daily_game_cap.RETAIN_DAYS + 1),
    ]


def test_stores_a_salted_hash_not_the_address(session_factory):
    cap = DailyGameCap(session_factory)
    cap.allows("203.0.113.7", "platinum", 3, DAY)
    cap.allows("203.0.113.7", "platinum", 3, DAY + timedelta(days=1))
    rows = _rows(session_factory)
    assert all("203.0.113.7" not in row.client_hash for row in rows)
    assert all(len(row.client_hash) == 64 for row in rows)
    # The day is part of the salt, so a client can't be followed from day to day.
    assert rows[0].client_hash != rows[1].client_hash


def test_creates_its_table_on_first_use(session_factory):
    engine = session_factory.kw["bind"]
    assert "data_game_access" not in inspect(engine).get_table_names()
    DailyGameCap(session_factory).allows("1.1.1.1", "platinum", 1, DAY)
    assert "data_game_access" in inspect(engine).get_table_names()


def test_workers_share_the_cap_through_the_database(session_factory):
    worker_a = DailyGameCap(session_factory)
    worker_b = DailyGameCap(session_factory)
    assert worker_a.allows("1.1.1.1", "platinum", 2, DAY)
    assert worker_b.allows("1.1.1.1", "emerald", 2, DAY)
    # Neither worker has seen both games, but the database has.
    assert not worker_a.allows("1.1.1.1", "crystal", 2, DAY)
    assert not worker_b.allows("1.1.1.1", "crystal", 2, DAY)
    assert worker_a.allows("1.1.1.1", "emerald", 2, DAY)
    assert worker_b.allows("1.1.1.1", "platinum", 2, DAY)


def test_workers_that_both_add_a_game_agree_which_one_fits(session_factory):
    # Simulate the race: both workers counted one game, then both inserted.
    with session_factory() as session:
        models.DataGameAccess.__table__.create(bind=session.get_bind())
        key = daily_game_cap.client_hash("1.1.1.1", DAY)
        for game in ("platinum", "emerald", "crystal"):
            session.add(models.DataGameAccess(client_hash=key, day=DAY, game=game))
        session.commit()
    for worker in (DailyGameCap(session_factory), DailyGameCap(session_factory)):
        assert worker.allows("1.1.1.1", "platinum", 2, DAY)
        assert worker.allows("1.1.1.1", "emerald", 2, DAY)
        assert not worker.allows("1.1.1.1", "crystal", 2, DAY)


def test_allows_the_request_when_the_database_is_down():
    def broken():
        raise OperationalError("SELECT 1", {}, Exception("connection refused"))

    assert DailyGameCap(broken).allows("1.1.1.1", "platinum", 1, DAY)


# The HTTP side

_versions = {
    14: SimpleNamespace(version_id=14, version_name="platinum", locations_ordered=[]),
    15: SimpleNamespace(version_id=15, version_name="emerald", locations_ordered=[]),
}
_fake_ref = SimpleNamespace(
    version_by_id=_versions.get,
    version_by_name=lambda name: next((v for v in _versions.values() if v.version_name == name), None),
    routes_for_version=lambda version_id: [SimpleNamespace(id=1, name="Route 201", data=[], derives_from=None)],
)


@pytest.fixture
def client(monkeypatch, session_factory):
    monkeypatch.setattr(daily_game_cap, "_cap", DailyGameCap(session_factory))
    monkeypatch.delenv("DATA_RATE_LIMIT", raising=False)
    monkeypatch.delenv("EDGE_SHARED_SECRET", raising=False)
    monkeypatch.delenv("TRUST_PROXY_HEADERS", raising=False)
    monkeypatch.setattr(routes, "reference_data", lambda db: _fake_ref)
    monkeypatch.setattr(gyms, "reference_data", lambda db: _fake_ref)
    monkeypatch.setattr(gyms, "gym_game_names", lambda db, name: [name])
    monkeypatch.setattr(gyms, "_gyms_for", lambda db, names: [])
    monkeypatch.setattr(trainers, "_trainer_list_json", lambda *args: [])
    app = FastAPI()
    app.include_router(trainers.router, prefix="/api/trainers")
    app.include_router(gyms.router, prefix="/api/gyms")
    app.include_router(routes.router, prefix="/api/routes")
    app.dependency_overrides[get_db] = lambda: None
    return TestClient(app)


def test_off_by_default(client, monkeypatch):
    monkeypatch.delenv("DATA_DAILY_GAME_LIMIT", raising=False)
    monkeypatch.setattr(daily_game_cap, "_cap", DailyGameCap(_failing_factory))
    for game in ("platinum", "emerald", "crystal", "gold", "red"):
        assert client.get(f"/api/trainers/{game}").status_code == 200


@pytest.mark.parametrize("value", ["", "0", "-3", "ten"])
def test_unusable_limits_leave_the_cap_off(monkeypatch, value):
    monkeypatch.setenv("DATA_DAILY_GAME_LIMIT", value)
    assert daily_game_cap.daily_game_limit() is None


def test_trainers_gyms_and_routes_of_one_game_count_once(client, monkeypatch):
    monkeypatch.setenv("DATA_DAILY_GAME_LIMIT", "1")
    assert client.get("/api/trainers/platinum").status_code == 200
    assert client.get("/api/trainers/platinum/important").status_code == 200
    assert client.get("/api/gyms/version/platinum/gyms").status_code == 200
    assert client.get("/api/routes/14/1").status_code == 200
    assert client.get("/api/routes/versions/14/pokemon-index").status_code == 200
    # Emerald is a second game, whichever endpoint asks for it.
    assert client.get("/api/routes/15/1").status_code == 429
    assert client.get("/api/gyms/version/emerald/gyms").status_code == 429
    assert client.get("/api/trainers/emerald").status_code == 429


def test_over_the_cap_is_a_429_with_retry_after(client, monkeypatch):
    monkeypatch.setenv("DATA_DAILY_GAME_LIMIT", "1")
    client.get("/api/trainers/platinum")
    resp = client.get("/api/trainers/emerald")
    assert resp.status_code == 429
    assert 0 < int(resp.headers["retry-after"]) <= 86400
    assert "1 different games today" in resp.json()["detail"]


def test_keys_on_the_same_client_as_the_rate_limit(client, monkeypatch):
    monkeypatch.setenv("DATA_DAILY_GAME_LIMIT", "1")
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "1")
    assert client.get("/api/trainers/platinum", headers={"X-Forwarded-For": "1.1.1.1"}).status_code == 200
    assert client.get("/api/trainers/emerald", headers={"X-Forwarded-For": "2.2.2.2"}).status_code == 200
    assert client.get("/api/trainers/emerald", headers={"X-Forwarded-For": "1.1.1.1"}).status_code == 429


def test_requests_that_skip_vercel_are_refused_when_the_secret_is_set(client, monkeypatch):
    monkeypatch.setenv("EDGE_SHARED_SECRET", "s3cret")
    assert client.get("/api/trainers/platinum").status_code == 403
    assert client.get("/api/trainers/platinum", headers={"x-nuzlify-edge-secret": "wrong"}).status_code == 403
    assert client.get("/api/gyms/version/platinum/gyms").status_code == 403
    assert client.get("/api/routes/14/1").status_code == 403
    assert client.get("/api/routes/versions/14/pokemon-index").status_code == 403
    ok = {"x-nuzlify-edge-secret": "s3cret"}
    assert client.get("/api/trainers/platinum", headers=ok).status_code == 200
    assert client.get("/api/routes/14/1", headers=ok).status_code == 200
