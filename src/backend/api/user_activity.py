"""Records which days each user was active, for daily/weekly/monthly user counts.

Called on every signed-in request. Each worker remembers who it has recorded
today, so a user costs at most one insert per worker per day.
"""
from __future__ import annotations

import logging
import threading
from datetime import date, datetime, timezone

from sqlalchemy import Date, bindparam, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

_INSERT = text(
    "INSERT INTO user_activity_days (user_id, day) VALUES (:user_id, :day) ON CONFLICT DO NOTHING"
).bindparams(bindparam("day", type_=Date))

_lock = threading.Lock()
_day: date | None = None
_recorded: set[int] = set()


def _utc_today() -> date:
    return datetime.now(timezone.utc).date()


def record_active_day(db: Session, user_id: int) -> None:
    """Mark the user active today (UTC). Never fails the request.

    Commits `db`, so call it before the request has made changes of its own.
    """
    global _day, _recorded
    today = _utc_today()
    with _lock:
        if _day != today:
            _day, _recorded = today, set()
        if user_id in _recorded:
            return
        # Marked before the insert: if it fails, this worker doesn't retry on
        # every request for the rest of the day.
        _recorded.add(user_id)
    try:
        db.execute(_INSERT, {"user_id": user_id, "day": today})
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        logger.exception("could not record user activity")
