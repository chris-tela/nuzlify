"""Account features the mobile apps need: deletion, Apple and mobile Google sign-in,
guest upgrades and setting a password. Runs against real Postgres (see pg.py), because
deletion depends on real foreign keys.
"""
import base64
import hashlib
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import sessionmaker

from backend.api import apple, user_activity
from backend.api.dependencies import get_db
from backend.api.routers import auth, users
from backend.db import models
from tests import pg

pytestmark = pytest.mark.skipif(pg.unavailable_reason() is not None, reason=pg.unavailable_reason() or "")

VERIFIER = "v" * 64
CHALLENGE = base64.urlsafe_b64encode(hashlib.sha256(VERIFIER.encode()).digest()).rstrip(b"=").decode()
GOOGLE = {"id": "g-1", "email": "ash@gmail.com", "verified_email": True, "name": "Ash"}


@pytest.fixture(scope="module")
def engine():
    with pg.scratch_database(load_sample=False) as eng:
        yield eng


@pytest.fixture
def db(engine, monkeypatch):
    monkeypatch.setattr(user_activity, "_day", None)
    monkeypatch.setattr(user_activity, "_recorded", set())
    session = sessionmaker(bind=engine, autoflush=False)()
    yield session
    session.rollback()
    session.execute(text('TRUNCATE "user", oauth_temp, all_pokemon RESTART IDENTITY CASCADE'))
    session.commit()
    session.close()


@pytest.fixture
def client(db, monkeypatch):
    monkeypatch.setattr(auth.limiter, "enabled", False)
    monkeypatch.setattr(auth.config, "GOOGLE_CLIENT_ID", "google-client")
    app = FastAPI()
    app.include_router(auth.router, prefix="/auth")
    app.include_router(users.router, prefix="/users")
    app.dependency_overrides[get_db] = lambda: db
    return TestClient(app, follow_redirects=False)


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def guest(client):
    body = client.post("/auth/guest").json()
    return body["user"]["id"], bearer(body["access_token"])


def add_run(db, user_id):
    run = models.GameFiles(user_id=user_id, trainer_name="Ash", game_name="red")
    db.add(run)
    db.commit()
    return run.id


def google_code(http, monkeypatch, info=GOOGLE, headers=None, **params):
    """Go through Google sign-in and return the URL the browser is sent back to."""
    monkeypatch.setattr(
        auth.google, "get_user_infos_from_google_token_url",
        lambda code: {"status": True, "user_infos": info},
    )
    started = http.get("/auth/google/login", params=params, headers=headers)
    assert started.status_code == 200, started.text
    state = parse_qs(urlparse(started.json()["url"]).query)["state"][0]
    return http.get("/auth/google/callback", params={"code": "x", "state": state}).headers["location"]


def code_in(url):
    return parse_qs(urlparse(url).query)["code"][0]


# --- deletion -------------------------------------------------------------

def test_delete_removes_the_account_and_everything_in_it(client, db):
    user_id, headers = guest(client)
    other_id, other_headers = guest(client)
    run_id, other_run = add_run(db, user_id), add_run(db, other_id)
    db.add(models.AllPokemon(
        id=25, poke_id=25, name="pikachu", types=["electric"], abilities=["static"], weight=60, base_hp=35,
        base_attack=55, base_defense=40, base_special_attack=50, base_special_defense=50, base_speed=90))
    db.commit()
    for game_file_id in (run_id, other_run):
        db.add(models.OwnedPokemon(
            game_file_id=game_file_id, poke_id=25, name="pikachu", types=["electric"], level=5,
            status=models.Status.PARTY))
    db.commit()
    client.get("/users/me", headers=other_headers)

    assert client.delete("/users/me", headers=headers).status_code == 204

    assert [u.id for u in db.query(models.User)] == [other_id]
    assert [g.id for g in db.query(models.GameFiles)] == [other_run]
    assert [p.game_file_id for p in db.query(models.OwnedPokemon)] == [other_run]
    assert [d.user_id for d in db.query(models.UserActivityDay)] == [other_id]


def test_a_deleted_accounts_token_stops_working(client):
    _, headers = guest(client)
    client.delete("/users/me", headers=headers)
    assert client.get("/users/me", headers=headers).status_code == 401


def test_delete_needs_sign_in(client):
    assert client.delete("/users/me").status_code in (401, 403)


def test_delete_revokes_apple_access(client, db, monkeypatch):
    revoked = []
    monkeypatch.setattr(apple, "revoke", revoked.append)
    user_id, headers = guest(client)
    db.get(models.User, user_id).apple_refresh_token = apple.encrypt_token("refresh-1")
    db.commit()
    assert client.delete("/users/me", headers=headers).status_code == 204
    assert revoked == ["refresh-1"]


def test_delete_still_works_when_apple_is_down(client, db, monkeypatch):
    def down(_token):
        raise apple.AppleError("down")
    monkeypatch.setattr(apple, "revoke", down)
    user_id, headers = guest(client)
    db.get(models.User, user_id).apple_refresh_token = apple.encrypt_token("refresh-1")
    db.commit()
    assert client.delete("/users/me", headers=headers).status_code == 204
    assert db.query(models.User).count() == 0


# --- Google ---------------------------------------------------------------

def test_web_google_sign_in_still_returns_to_the_site(client, monkeypatch):
    url = google_code(client, monkeypatch)
    assert url.startswith(f"{auth.config.FRONTEND_URL}/auth/callback?code=")
    body = client.post("/auth/exchange-code", json={"code": code_in(url)}).json()
    assert body["user"]["email"] == "ash@gmail.com"
    assert body["left_guest_runs"] == 0


def test_mobile_google_returns_to_the_app_and_needs_the_verifier(client, monkeypatch):
    url = google_code(client, monkeypatch, client="mobile", code_challenge=CHALLENGE)
    assert url.startswith("nuzlify://auth/callback?code=")
    code = code_in(url)
    assert client.post("/auth/exchange-code", json={"code": code}).status_code == 400
    assert client.post("/auth/exchange-code", json={"code": code, "code_verifier": "w" * 64}).status_code == 400
    assert client.post("/auth/exchange-code", json={"code": code, "code_verifier": VERIFIER}).status_code == 200
    # single use
    assert client.post("/auth/exchange-code", json={"code": code, "code_verifier": VERIFIER}).status_code == 400


def test_mobile_google_without_a_challenge_is_refused(client):
    assert client.get("/auth/google/login", params={"client": "mobile"}).status_code == 400


def test_google_keeps_a_guests_runs(client, db, monkeypatch):
    guest_id, headers = guest(client)
    run = add_run(db, guest_id)
    url = google_code(client, monkeypatch)
    body = client.post("/auth/exchange-code", json={"code": code_in(url)}, headers=headers).json()
    assert body["user"]["id"] == guest_id
    assert body["user"]["is_guest"] is False
    assert body["user"]["username"] == "ash"
    assert db.get(models.GameFiles, run).user_id == guest_id


def test_existing_google_account_reports_the_guest_runs_left_behind(client, db, monkeypatch):
    first = client.post("/auth/exchange-code", json={"code": code_in(google_code(client, monkeypatch))}).json()
    guest_id, headers = guest(client)
    add_run(db, guest_id)
    url = google_code(client, monkeypatch)
    body = client.post("/auth/exchange-code", json={"code": code_in(url)}, headers=headers).json()
    assert body["user"]["id"] == first["user"]["id"]
    assert body["left_guest_runs"] == 1
    assert db.get(models.User, guest_id) is not None


def test_whoever_starts_the_flow_cannot_attach_a_victim_to_their_guest(client, monkeypatch):
    """An attacker's guest token at the start must not matter: only the caller finishing counts."""
    attacker_id, attacker_headers = guest(client)
    url = google_code(client, monkeypatch, headers=attacker_headers)
    body = client.post("/auth/exchange-code", json={"code": code_in(url)}).json()
    assert body["user"]["id"] != attacker_id


# --- Apple ----------------------------------------------------------------

@pytest.fixture
def apple_ok(monkeypatch):
    claims = {"sub": "apple-1", "email": "x@privaterelay.appleid.com", "email_verified": "true"}
    monkeypatch.setattr(apple, "verify_identity_token", lambda token, nonce: claims)
    monkeypatch.setattr(apple, "exchange_code", lambda code: ("refresh-1", "apple-1"))
    return claims


APPLE_BODY = {"identity_token": "t", "authorization_code": "c", "nonce": "n" * 32, "name": "Misty"}


def test_apple_creates_then_finds_the_account(client, db, apple_ok):
    first = client.post("/auth/apple", json=APPLE_BODY).json()
    again = client.post("/auth/apple", json={**APPLE_BODY, "name": None}).json()
    assert first["user"]["id"] == again["user"]["id"]
    assert first["user"]["oauth_provider"] == "apple"
    assert first["user"]["username"] == "misty"
    stored = db.get(models.User, first["user"]["id"]).apple_refresh_token
    assert "refresh-1" not in stored
    assert apple.decrypt_token(stored) == "refresh-1"


def test_apple_keeps_a_guests_runs(client, db, apple_ok):
    guest_id, headers = guest(client)
    add_run(db, guest_id)
    assert client.post("/auth/apple", json=APPLE_BODY, headers=headers).json()["user"]["id"] == guest_id


def test_apple_refuses_a_code_from_another_person(client, db, apple_ok, monkeypatch):
    monkeypatch.setattr(apple, "exchange_code", lambda code: ("refresh-2", "someone-else"))
    assert client.post("/auth/apple", json=APPLE_BODY).status_code == 401
    assert db.query(models.User).count() == 0


def test_apple_bad_token_is_401(client, monkeypatch):
    def bad(token, nonce):
        raise apple.AppleError("bad")
    monkeypatch.setattr(apple, "verify_identity_token", bad)
    assert client.post("/auth/apple", json=APPLE_BODY).status_code == 401


def test_apple_does_not_strip_a_google_accounts_email(client, db, apple_ok, monkeypatch):
    google_user = client.post(
        "/auth/exchange-code", json={"code": code_in(google_code(client, monkeypatch))}).json()["user"]
    apple_ok["email"] = "ash@gmail.com"
    apple_user = client.post("/auth/apple", json=APPLE_BODY).json()["user"]
    assert apple_user["id"] != google_user["id"]
    assert apple_user["email"] is None
    db.expire_all()
    assert db.get(models.User, google_user["id"]).email == "ash@gmail.com"


# --- password -------------------------------------------------------------

def test_oauth_user_can_set_a_password_and_sign_in_with_it(client, apple_ok):
    body = client.post("/auth/apple", json=APPLE_BODY).json()
    headers = bearer(body["access_token"])
    assert body["user"]["has_password"] is False
    changed = client.put("/users/me/password", json={"new_password": "pikachu123"}, headers=headers)
    assert changed.json()["has_password"] is True
    login = client.post("/auth/login", json={"username": "misty", "password": "pikachu123"})
    assert login.status_code == 200


def test_changing_a_password_needs_the_current_one(client):
    body = client.post("/auth/register", json={"username": "brock", "password": "onix12345"}).json()
    headers = bearer(body["access_token"])
    put = lambda **data: client.put("/users/me/password", json=data, headers=headers).status_code  # noqa: E731
    assert put(new_password="geodude123") == 400
    assert put(new_password="geodude123", current_password="wrong") == 400
    assert put(new_password="geodude123", current_password="onix12345") == 200


def test_guests_register_instead_of_setting_a_password(client):
    _, headers = guest(client)
    assert client.put("/users/me/password", json={"new_password": "pikachu123"}, headers=headers).status_code == 400
