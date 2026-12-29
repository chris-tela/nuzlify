"""Active days, signup dates and guest upgrades (api/user_activity.py)."""
from datetime import date

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from backend.api import user_activity
from backend.api.dependencies import get_db
from backend.api.routers import auth
from backend.db import models


@pytest.fixture
def db(monkeypatch):
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})
    models.User.__table__.create(engine)
    models.UserActivityDay.__table__.create(engine)
    monkeypatch.setattr(user_activity, "_day", None)
    monkeypatch.setattr(user_activity, "_recorded", set())
    session = sessionmaker(bind=engine)()
    yield session
    session.close()


@pytest.fixture
def client(db, monkeypatch):
    monkeypatch.setattr(auth.limiter, "enabled", False)
    app = FastAPI()
    app.include_router(auth.router)
    app.dependency_overrides[get_db] = lambda: db
    return TestClient(app)


def _days(db):
    rows = db.query(models.UserActivityDay).order_by(models.UserActivityDay.day).all()
    return [(row.user_id, row.day) for row in rows]


def _guest(client):
    body = client.post("/guest").json()
    return body["user"]["id"], {"Authorization": f"Bearer {body['access_token']}"}


def test_signed_in_requests_record_one_row_per_day(client, db, monkeypatch):
    user_id, headers = _guest(client)
    for day in (date(2026, 12, 24), date(2026, 12, 24), date(2026, 12, 25)):
        monkeypatch.setattr(user_activity, "_utc_today", lambda day=day: day)
        assert client.get("/me", headers=headers).status_code == 200
    assert _days(db) == [(user_id, date(2026, 12, 24)), (user_id, date(2026, 12, 25))]


def test_a_second_worker_recording_the_same_day_is_harmless(client, db, monkeypatch):
    user_id, headers = _guest(client)
    client.get("/me", headers=headers)
    monkeypatch.setattr(user_activity, "_recorded", set())
    assert client.get("/me", headers=headers).status_code == 200
    assert len(_days(db)) == 1


def test_a_failed_write_does_not_fail_the_request(client, db):
    user_id, headers = _guest(client)
    models.UserActivityDay.__table__.drop(db.get_bind())
    response = client.get("/me", headers=headers)
    assert response.status_code == 200
    assert response.json()["id"] == user_id


def test_guest_upgrade_keeps_the_signup_date_and_stamps_the_upgrade(client, db):
    user_id, headers = _guest(client)
    user = db.get(models.User, user_id)
    created = user.created_at
    assert created is not None and user.upgraded_at is None

    response = client.post("/register", json={"username": "trainer", "password": "password1"}, headers=headers)

    assert response.status_code == 201
    db.refresh(user)
    assert user.created_at == created
    assert user.upgraded_at is not None
