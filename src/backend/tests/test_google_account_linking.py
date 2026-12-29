"""Google sign-in must only resolve accounts by Google ID, never by email.

Any signed-in user could set an unverified email on their account, and the
Google callback used to sign a first-time Google user into whichever account
held their email. An attacker who claimed a victim's address in advance was
handed the victim's Google identity and kept password access to everything the
victim tracked afterwards.
"""
import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from backend.api.routers import auth
from backend.api.schemas import ExchangeCode, UserUpdate
from backend.db import models

VICTIM_EMAIL = "victim@gmail.com"
VICTIM_GOOGLE_ID = "1234567890"


@pytest.fixture
def db():
    engine = create_engine("sqlite://")
    models.User.__table__.create(engine)
    # oauth_temp's Postgres now() default does not compile for SQLite.
    with engine.begin() as conn:
        conn.execute(text(
            "CREATE TABLE oauth_temp (key VARCHAR(64) PRIMARY KEY, kind VARCHAR(16) NOT NULL, "
            "payload JSON NOT NULL, expires_at TIMESTAMP, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)"
        ))
    session = sessionmaker(bind=engine)()
    yield session
    session.close()


def _squatter(db):
    """A password account that has claimed the victim's email via PUT /users/me."""
    user = models.User(username="attacker1", hashed_password="hash", email=VICTIM_EMAIL)
    db.add(user)
    db.commit()
    return user


def _google_info(**overrides):
    info = {"id": VICTIM_GOOGLE_ID, "email": VICTIM_EMAIL, "verified_email": True, "name": "Victim"}
    info.update(overrides)
    return info


def _run_callback(db, monkeypatch, google_info):
    """Drive the real callback and code exchange, and return the user the issued auth code signs in."""
    monkeypatch.setattr(
        auth.google, "get_user_infos_from_google_token_url",
        lambda code: {"status": True, "user_infos": google_info},
    )
    # No expiry: SQLite hands back naive datetimes the callback cannot compare.
    db.add(models.OAuthTemp(key="state123", kind="oauth_state", payload={}))
    db.commit()
    auth.google_callback(code="google-code", state="state123", db=db)
    row = db.query(models.OAuthTemp).filter(models.OAuthTemp.kind == "auth_code").one()
    row.expires_at = None
    db.commit()
    signed_in = auth.exchange_code(ExchangeCode(code=row.key), db=db, credentials=None)
    return db.get(models.User, signed_in.user.id)


def test_callback_does_not_sign_into_an_account_that_claimed_the_email(db, monkeypatch):
    attacker = _squatter(db)

    signed_in = _run_callback(db, monkeypatch, _google_info())

    assert signed_in.id != attacker.id
    db.refresh(attacker)
    assert attacker.oauth_provider is None
    assert attacker.oauth_provider_id is None


def test_verified_google_email_is_taken_back_from_the_squatter(db, monkeypatch):
    attacker = _squatter(db)

    signed_in = _run_callback(db, monkeypatch, _google_info())

    db.refresh(attacker)
    assert attacker.email is None
    assert signed_in.email == VICTIM_EMAIL
    assert signed_in.oauth_provider == "google"
    assert signed_in.oauth_provider_id == VICTIM_GOOGLE_ID


def test_unverified_google_email_is_neither_stored_nor_taken(db, monkeypatch):
    attacker = _squatter(db)

    signed_in = _run_callback(db, monkeypatch, _google_info(verified_email=False))

    db.refresh(attacker)
    assert signed_in.id != attacker.id
    assert signed_in.email is None
    assert attacker.email == VICTIM_EMAIL


def test_returning_google_user_is_matched_by_google_id(db, monkeypatch):
    existing = models.User(
        username="victim", email=VICTIM_EMAIL,
        oauth_provider="google", oauth_provider_id=VICTIM_GOOGLE_ID,
    )
    db.add(existing)
    db.commit()

    signed_in = _run_callback(db, monkeypatch, _google_info(email="renamed@gmail.com"))

    assert signed_in.id == existing.id
    assert db.query(models.User).count() == 1


def test_profile_update_rejects_email_changes(db):
    user = models.User(username="attacker1", hashed_password="hash")
    db.add(user)
    db.commit()

    with pytest.raises(HTTPException) as exc:
        auth.update_current_user_profile(UserUpdate(email=VICTIM_EMAIL), user, db)

    assert exc.value.status_code == 400
    db.refresh(user)
    assert user.email is None
