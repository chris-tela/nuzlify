"""In-process cache of the read-only reference tables.

The reference tables (all_pokemon, version, generation, type, move, item,
ability, route, gym, trainer) only change when a populate or migration script
runs; no request writes to them. Reading them per request was most of the
database's egress: every page view re-sent the same rows from Supabase, often
one row per query (a full Version row inside nearly every helper, an AllPokemon
row per species tile, the whole evolution_data column per run open, the whole
trainer roster per difficulty).

Each worker now loads a table once, on first use, and serves it from memory.

Freshness: at most every CHECK_INTERVAL_SECONDS the cache reads the insert /
update / delete counters of those tables from pg_stat_user_tables (one small
query). If any counter moved, a script wrote to a table, and every section is
dropped and reloaded on next use. So a data fix shows up within a few minutes,
with no restart. If the counters can't be read, sections expire after
FALLBACK_TTL_SECONDS instead.

Connections: loads and freshness checks run on the calling request's own
connection, taken before the cache lock. A request therefore never holds the
lock while waiting on the pool, and never needs a second pooled connection;
otherwise a burst of requests on a cold cache could each hold a connection
while waiting for the lock that the loader holds while waiting for a
connection.

Cached rows are detached ORM objects shared by every request in the worker.
Treat them as read-only: copy a list or dict before storing it on another
row or changing it.
"""
from __future__ import annotations

import logging
import threading
import time
from collections import OrderedDict
from typing import Any, Callable

from sqlalchemy import text
from sqlalchemy.orm import Session

from . import models

logger = logging.getLogger(__name__)

REFERENCE_TABLES = (
    "all_pokemon", "version", "generation", "type", "move",
    "item", "ability", "route", "gym", "trainer",
)
CHECK_INTERVAL_SECONDS = 300
FALLBACK_TTL_SECONDS = 600
# Budget for memoized response payloads (pre-serialized trainer rosters).
# Each entry is charged its payload plus a fixed overhead for the key and
# bookkeeping, and the entry count is capped, so many tiny payloads can't
# grow memory past the budget.
MEMO_BUDGET_BYTES = 48 * 1024 * 1024
MEMO_ENTRY_OVERHEAD_BYTES = 1024
MEMO_MAX_ENTRIES = 256

_STAMP_SQL = text(
    "SELECT relname, n_tup_ins + n_tup_upd + n_tup_del "
    "FROM pg_stat_user_tables "
    "WHERE schemaname = 'public' AND relname = ANY(:names) "
    "ORDER BY relname"
)
_CLEAR_STATS_SNAPSHOT_SQL = text("SELECT pg_stat_clear_snapshot()")


class _SharedState:
    """What one worker keeps per engine: loaded sections and memoized payloads."""

    def __init__(self):
        self.lock = threading.RLock()
        self.sections: dict[str, Any] = {}
        self.memo: OrderedDict[Any, bytes] = OrderedDict()
        self.memo_cost = 0
        self.stamp: Any = None
        self.last_check = float("-inf")  # so the first call always checks, even soon after boot

    def clear(self) -> None:
        with self.lock:
            self.sections = {}
            self.memo = OrderedDict()
            self.memo_cost = 0


class ReferenceCache:
    """Reference lookups for one session, backed by the worker's shared state.

    Without shared state (a test double standing in for a Session) every
    section is read straight from `db` and nothing outlives the instance.
    """

    def __init__(self, db, state: _SharedState | None = None):
        self._db = db
        self._state = state
        self._local: dict[str, Any] = {}

    # Freshness

    def ensure_fresh(self) -> None:
        state = self._state
        if state is None:
            return
        if time.monotonic() - state.last_check < CHECK_INTERVAL_SECONDS:
            return
        conn = self._db.connection()  # before the lock; see module docstring
        with state.lock:
            if time.monotonic() - state.last_check < CHECK_INTERVAL_SECONDS:
                return
            stamp = self._read_stamp(conn)
            state.last_check = time.monotonic()
            if stamp != state.stamp:
                if state.stamp is not None:
                    logger.info("Reference tables changed; reloading cached reference data")
                state.stamp = stamp
                state.clear()

    def _read_stamp(self, conn):
        try:
            # A savepoint keeps a failure from aborting the request's transaction.
            with conn.begin_nested():
                # Stats views are snapshotted per transaction; this check runs
                # inside the request's transaction, so drop any earlier snapshot.
                conn.execute(_CLEAR_STATS_SNAPSHOT_SQL)
                rows = conn.execute(_STAMP_SQL, {"names": list(REFERENCE_TABLES)}).all()
            return tuple((r[0], int(r[1] or 0)) for r in rows)
        except Exception:  # not Postgres, or the stats view is unavailable
            logger.warning("Could not read reference table stats; using a time-based expiry", exc_info=True)
            return ("ttl", int(time.time() // FALLBACK_TTL_SECONDS))

    def clear(self) -> None:
        if self._state is not None:
            self._state.clear()
        self._local = {}

    # Loading

    def _load(self, conn, loader: Callable[[Any], Any]):
        """Run `loader` in a short-lived session on the request's connection."""
        with Session(bind=conn, autoflush=False) as session:
            result = loader(session)
            session.expunge_all()
            return result

    def _section(self, key: str, loader: Callable[[Any], Any]):
        state = self._state
        if state is None:
            if key not in self._local:
                self._local[key] = loader(self._db)
            return self._local[key]
        sections = state.sections
        if key in sections:
            return sections[key]
        conn = self._db.connection()  # before the lock; see module docstring
        with state.lock:
            sections = state.sections
            if key not in sections:
                sections[key] = self._load(conn, loader)
            return sections[key]

    def memo_bytes(self, key, builder: Callable[[], bytes]) -> bytes:
        """A serialized payload built from reference data, kept until the data changes."""
        state = self._state
        if state is None:
            return builder()
        with state.lock:
            hit = state.memo.get(key)
            if hit is not None:
                state.memo.move_to_end(key)
                return hit
        payload = builder()
        with state.lock:
            if key not in state.memo:
                state.memo[key] = payload
                state.memo_cost += len(payload) + MEMO_ENTRY_OVERHEAD_BYTES
                while len(state.memo) > 1 and (
                    state.memo_cost > MEMO_BUDGET_BYTES or len(state.memo) > MEMO_MAX_ENTRIES
                ):
                    _, evicted = state.memo.popitem(last=False)
                    state.memo_cost -= len(evicted) + MEMO_ENTRY_OVERHEAD_BYTES
        return payload

    # Pokemon

    def _pokemon(self) -> dict:
        def load(db):
            rows = db.query(models.AllPokemon).order_by(models.AllPokemon.name).all()
            by_id_order = sorted(rows, key=lambda p: (p.id if p.id is not None else 0, p.poke_id))
            by_form: dict[str, list] = {}
            by_name: dict[str, Any] = {}
            for p in by_id_order:
                for form in p.forms or []:
                    if isinstance(form, str):
                        by_form.setdefault(form, []).append(p)
                by_name.setdefault(p.name, p)
            return {
                "by_name_order": rows,
                "by_id_order": by_id_order,
                "by_poke_id": {p.poke_id: p for p in rows},
                "by_form": by_form,
                "by_name": by_name,
            }
        return self._section("pokemon", load)

    def all_pokemon(self) -> list:
        """Every AllPokemon row, in id order."""
        return self._pokemon()["by_id_order"]

    def pokemon_by_id(self, poke_id):
        return self._pokemon()["by_poke_id"].get(poke_id)

    def pokemon_with_form(self, name: str) -> list:
        """Rows whose forms array contains `name` exactly, in id order."""
        return list(self._pokemon()["by_form"].get(name, ()))

    def pokemon_named(self, name: str):
        return self._pokemon()["by_name"].get(name)

    def search_pokemon(self, query: str, limit: int) -> list:
        """Rows with any form containing `query` (case-insensitive), by name."""
        q = query.lower()
        out = []
        for p in self._pokemon()["by_name_order"]:
            if any(isinstance(f, str) and q in f.lower() for f in (p.forms or [])):
                out.append(p)
                if len(out) >= limit:
                    break
        return out

    # Versions and generations

    def _versions(self) -> dict:
        def load(db):
            versions = sorted(db.query(models.Version).all(), key=lambda v: v.version_id)
            by_name: dict[str, Any] = {}
            for v in versions:
                by_name.setdefault(v.version_name, v)
            return {
                "list": versions,
                "by_name": by_name,
                "by_id": {v.version_id: v for v in versions},
            }
        return self._section("versions", load)

    def versions(self) -> list:
        return self._versions()["list"]

    def version_by_name(self, name):
        return self._versions()["by_name"].get(name)

    def version_by_id(self, version_id):
        return self._versions()["by_id"].get(version_id)

    def _generations(self) -> dict:
        def load(db):
            gens = sorted(db.query(models.Generation).all(), key=lambda g: g.generation_id)
            return {"list": gens, "by_id": {g.generation_id: g for g in gens}}
        return self._section("generations", load)

    def generations(self) -> list:
        return self._generations()["list"]

    def generation(self, generation_id):
        return self._generations()["by_id"].get(generation_id)

    # Types, moves, items, abilities

    def types(self) -> list:
        return self._section(
            "types", lambda db: sorted(db.query(models.Type).all(), key=lambda t: t.id)
        )

    def _moves(self) -> dict:
        def load(db):
            rows = db.query(models.Move).order_by(models.Move.name, models.Move.id).all()
            by_name: dict[str, Any] = {}
            for m in rows:
                by_name[m.name] = m
            return {"list": rows, "by_name": by_name}
        return self._section("moves", load)

    def moves_up_to(self, generation: int) -> list:
        """Moves introduced at or before `generation`, ordered by name."""
        return [m for m in self._moves()["list"] if m.generation <= generation]

    def move_named(self, name: str):
        return self._moves()["by_name"].get(name)

    def _items(self) -> dict:
        def load(db):
            rows = db.query(models.Item).order_by(models.Item.name).all()
            return {"list": rows, "by_lower": {r.name.lower(): r for r in rows}}
        return self._section("items", load)

    def items(self) -> list:
        """Every item, ordered by name."""
        return self._items()["list"]

    def item_named(self, lower_name: str):
        return self._items()["by_lower"].get(lower_name)

    def ability_description(self, lower_name: str):
        abilities = self._section(
            "abilities",
            lambda db: {r.name.lower(): r.description for r in db.query(models.Ability).all()},
        )
        return abilities.get(lower_name)

    # Trainers

    def trainer_difficulties(self) -> frozenset:
        """Every non-null Trainer.difficulty value."""
        return self._section(
            "trainer_difficulties",
            lambda db: frozenset(
                d for (d,) in db.query(models.Trainer.difficulty).distinct().all() if d is not None
            ),
        )

    # Routes

    def routes_for_version(self, version_id: int) -> list:
        """Every Route row of a version, in id order. Unknown versions are not cached."""
        if self.version_by_id(version_id) is None:
            return []
        return self._section(
            f"routes:{version_id}",
            lambda db: sorted(
                db.query(models.Route).filter(models.Route.version_id == version_id).all(),
                key=lambda r: r.id,
            ),
        )

    # Gyms

    def gym_rows(self, builder: Callable[[Any], dict]) -> dict:
        """Gym data grouped by game, built once by `builder(session)`."""
        return self._section("gyms", builder)


_shared: dict[Any, _SharedState] = {}
_shared_lock = threading.Lock()


def reference_data(db) -> ReferenceCache:
    """Reference lookups for this session.

    Real sessions share one state per engine (a session bound to a Connection
    resolves to that connection's engine). Anything else (a test double) gets
    a fresh, unshared instance that reads through to it.
    """
    engine = None
    if isinstance(db, Session):
        try:
            bind = db.get_bind()
            engine = getattr(bind, "engine", bind)
        except Exception:
            engine = None
    if engine is None:
        return ReferenceCache(db)
    state = _shared.get(engine)
    if state is None:
        with _shared_lock:
            state = _shared.setdefault(engine, _SharedState())
    cache = ReferenceCache(db, state)
    cache.ensure_fresh()
    return cache


def peek_pokemon(poke_id):
    """A cached AllPokemon row if any shared cache already holds it; never queries."""
    for state in list(_shared.values()):
        section = state.sections.get("pokemon")
        if section:
            row = section["by_poke_id"].get(poke_id)
            if row is not None:
                return row
    return None
