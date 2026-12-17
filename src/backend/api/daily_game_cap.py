"""Optional daily cap on how many different games one client loads game data for.

The roster, gym and route endpoints return a whole game's data per request, so
a script can copy every game in about thirty requests, well inside any
per-minute limit. A player opens one to three games a day. This cap allows
DATA_DAILY_GAME_LIMIT different games per client per UTC day; a game the
client already loaded today always loads again. Past the cap the API answers
429 with Retry-After set to the seconds left until 00:00 UTC.

OFF unless DATA_DAILY_GAME_LIMIT is set to a positive number, for example "10".

Clients are keyed by rate_limits.client_key(), the same key as the per-minute
limit, so set TRUST_PROXY_HEADERS (and EDGE_SHARED_SECRET) as described there.
Everyone gets the same cap, signed in or not: guest accounts are free and
instant to create, so a higher cap for accounts would only be a detour around
it, and the data endpoints do not need sign-in anyway.

Production runs several uvicorn workers, so the games each client loaded live
in Postgres (models.DataGameAccess) with an in-process cache in front: the
database is only read the first time a worker sees a client load a game that
day. The table holds HMAC(SECRET_KEY, day + client key), never an address,
and rows older than RETAIN_DAYS are deleted once a day per worker. The table
is created on first use if it is missing, so turning the cap on needs no
migration step. If the database is unavailable the request is allowed, so the
cap can never take the data endpoints down with it.
"""
from __future__ import annotations

import hashlib
import hmac
import logging
import os
import threading
from datetime import date, datetime, time, timedelta, timezone
from typing import Callable

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session
from starlette.requests import Request

from ..db import models
from .rate_limits import client_key, require_edge

logger = logging.getLogger(__name__)

RETAIN_DAYS = 2
# The cache holds at most the cap's worth of games per client; drop it all if
# a flood of distinct clients ever grows it past this many.
_MAX_CACHED_CLIENTS = 100_000
_GAME_KEY_LENGTH = models.DataGameAccess.game.type.length

# Trainer URLs name some games the way the roster rows spell them.
_GAME_KEY_ALIASES = {"xy": "x-y"}


def daily_game_limit() -> int | None:
    raw = os.environ.get("DATA_DAILY_GAME_LIMIT", "").strip()
    if not raw:
        return None
    try:
        limit = int(raw)
    except ValueError:
        logger.warning("DATA_DAILY_GAME_LIMIT=%r is not a number; the daily game cap is off", raw)
        return None
    return limit if limit > 0 else None


def game_key(name: str) -> str:
    """One key per game, whichever endpoint and spelling named it.

    Version names are kebab-case ("omega-ruby"); some trainer URLs use the
    spaced spelling ("omega ruby"). Routes name the version by id; callers
    resolve that to the version name first.
    """
    key = "-".join((name or "").lower().split())
    return _GAME_KEY_ALIASES.get(key, key)[:_GAME_KEY_LENGTH]


def _utc_today() -> date:
    return datetime.now(timezone.utc).date()


def seconds_until_next_utc_day(now: datetime | None = None) -> int:
    now = now or datetime.now(timezone.utc)
    midnight = datetime.combine(now.date() + timedelta(days=1), time(0), tzinfo=timezone.utc)
    return max(1, int((midnight - now).total_seconds() + 0.999))


def _secret() -> bytes:
    from .config import SECRET_KEY

    return SECRET_KEY.encode("utf-8")


def client_hash(client: str, day: date) -> str:
    """Salted with SECRET_KEY and the day, so stored rows can't be matched to an address."""
    return hmac.new(_secret(), f"{day.isoformat()}|{client}".encode("utf-8"), hashlib.sha256).hexdigest()


def _default_session_factory() -> Session:
    from ..db.database import SessionLocal

    return SessionLocal()


class DailyGameCap:
    """The cap's bookkeeping for one process. Every worker has its own instance."""

    def __init__(self, session_factory: Callable[[], Session] = _default_session_factory):
        self._session_factory = session_factory
        self._lock = threading.Lock()
        self._day: date | None = None
        self._allowed: dict[str, list[str]] = {}  # client hash -> games within the cap, in order
        self._cleanup_due = False
        self._table_ready = False

    def allows(self, client: str, game: str, limit: int, today: date | None = None) -> bool:
        today = today or _utc_today()
        with self._lock:
            if self._day != today:
                self._day = today
                self._allowed = {}
                self._cleanup_due = True
            cleanup, self._cleanup_due = self._cleanup_due, False
        key = client_hash(client, today)
        cached = self._allowed.get(key)
        if cached is not None:
            if game in cached:
                return True
            if len(cached) >= limit:
                return False
        try:
            games = self._record(key, today, game, limit, cleanup)
        except SQLAlchemyError:
            logger.exception("daily game cap: database unavailable, allowing the request")
            return True
        within = games[:limit]
        with self._lock:
            if self._day == today:
                if len(self._allowed) >= _MAX_CACHED_CLIENTS:
                    self._allowed = {}
                self._allowed[key] = within
        return game in within

    def _record(self, key: str, day: date, game: str, limit: int, cleanup: bool) -> list[str]:
        """The client's games today in the order first loaded, adding `game` if there is room.

        Positions are fixed once a row is in, so two workers adding a client's
        next game at once still agree which one is within the cap; the other
        is refused everywhere for the rest of the day.
        """
        session = self._session_factory()
        try:
            self._ensure_table(session)
            if cleanup:
                session.query(models.DataGameAccess).filter(
                    models.DataGameAccess.day < day - timedelta(days=RETAIN_DAYS)
                ).delete(synchronize_session=False)
                session.commit()
            games = self._games(session, key, day)
            if game not in games and len(games) < limit:
                session.add(models.DataGameAccess(client_hash=key, day=day, game=game))
                try:
                    session.commit()
                except IntegrityError:
                    session.rollback()  # another worker added the same game first
                games = self._games(session, key, day)
            return games
        finally:
            session.close()

    @staticmethod
    def _games(session: Session, key: str, day: date) -> list[str]:
        rows = (
            session.query(models.DataGameAccess.game)
            .filter(models.DataGameAccess.client_hash == key, models.DataGameAccess.day == day)
            .order_by(models.DataGameAccess.id)
            .all()
        )
        return [row.game for row in rows]

    def _ensure_table(self, session: Session) -> None:
        if self._table_ready:
            return
        try:
            models.DataGameAccess.__table__.create(bind=session.get_bind(), checkfirst=True)
        except SQLAlchemyError:
            # Another worker created it between the check and the create.
            logger.info("daily game cap: data_game_access already created by another worker")
        self._table_ready = True


_cap = DailyGameCap()


def enforce_daily_game_cap(request: Request, game: str) -> None:
    """Raise 429 if this client is over today's cap and `game` is new to it."""
    limit = daily_game_limit()
    if limit is None:
        return
    if _cap.allows(client_key(request), game_key(game), limit):
        return
    raise HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail=(
            f"You've opened game data for {limit} different games today, the daily maximum. "
            "Games you've already opened keep working; others open again after 00:00 UTC."
        ),
        headers={"Retry-After": str(seconds_until_next_utc_day())},
    )


def guard_game_data(request: Request, game: str) -> None:
    """The checks every bulk game-data endpoint runs first: came through Vercel, within the daily cap."""
    require_edge(request)
    enforce_daily_game_cap(request, game)
