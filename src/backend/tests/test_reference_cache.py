"""Tests for the in-process reference data cache (db/reference_cache.py)."""
import threading
from types import SimpleNamespace

import pytest

from backend.db import models
from backend.db import reference_cache
from backend.db.reference_cache import ReferenceCache, _SharedState, reference_data


def _mon(id_, poke_id, name, forms=None, types=("normal",)):
    return SimpleNamespace(
        id=id_, poke_id=poke_id, name=name, forms=forms or [name],
        types=list(types), past_types=None, evolution_data=None,
    )


POKEMON = [
    _mon(2, 10103, "vulpix-alola", ["vulpix-alola", "vulpix"], ("ice",)),
    _mon(1, 37, "vulpix", ["vulpix"], ("fire",)),
    _mon(3, 25, "pikachu"),
    _mon(4, 26, "raichu"),
]
VERSIONS = [
    SimpleNamespace(version_id=12, version_name="diamond", generation_id=4),
    SimpleNamespace(version_id=1, version_name="red", generation_id=1),
]
MOVES = [
    SimpleNamespace(id=2, name="thunderbolt", type_name="electric", generation=1),
    SimpleNamespace(id=1, name="u-turn", type_name="bug", generation=4),
]
ROUTES = [SimpleNamespace(id=5, name="route-201", version_id=12)]


class _Query:
    def __init__(self, rows):
        self._rows = rows

    def order_by(self, *columns):
        # Mirror the ORDER BY name the cache asks for.
        return _Query(sorted(self._rows, key=lambda r: r.name))

    def filter(self, *_args):
        return self

    def all(self):
        return list(self._rows)


class _Db:
    """Stands in for a Session; counts reads per model and connection checkouts."""

    def __init__(self):
        self.reads = {}
        self.connections = 0

    def query(self, model):
        self.reads[model.__name__] = self.reads.get(model.__name__, 0) + 1
        rows = {
            models.AllPokemon: POKEMON,
            models.Version: VERSIONS,
            models.Move: MOVES,
            models.Route: ROUTES,
        }.get(model, [])
        return _Query(rows)

    def connection(self):
        self.connections += 1
        return ("conn", id(self))


class TestLookups:
    def test_forms_lookup_is_in_id_order(self):
        cache = ReferenceCache(_Db())
        assert [p.poke_id for p in cache.pokemon_with_form("vulpix")] == [37, 10103]

    def test_by_id_and_name(self):
        cache = ReferenceCache(_Db())
        assert cache.pokemon_by_id(25).name == "pikachu"
        assert cache.pokemon_by_id(999) is None
        assert cache.pokemon_named("raichu").poke_id == 26

    def test_search_is_by_name_and_limited(self):
        cache = ReferenceCache(_Db())
        assert [p.name for p in cache.search_pokemon("vulp", 10)] == ["vulpix", "vulpix-alola"]
        assert [p.name for p in cache.search_pokemon("i", 2)] == ["pikachu", "raichu"]

    def test_versions_sorted_by_id(self):
        cache = ReferenceCache(_Db())
        assert [v.version_name for v in cache.versions()] == ["red", "diamond"]
        assert cache.version_by_name("diamond").version_id == 12
        assert cache.version_by_id(1).version_name == "red"

    def test_moves_up_to_generation(self):
        cache = ReferenceCache(_Db())
        assert [m.name for m in cache.moves_up_to(3)] == ["thunderbolt"]
        assert [m.name for m in cache.moves_up_to(9)] == ["thunderbolt", "u-turn"]

    def test_section_is_read_once(self):
        db = _Db()
        cache = ReferenceCache(db)
        cache.pokemon_by_id(25)
        cache.pokemon_named("vulpix")
        cache.search_pokemon("pika", 5)
        assert db.reads["AllPokemon"] == 1


@pytest.fixture
def shared(monkeypatch):
    """A shared state whose loads read from a fake db and whose stamps are scripted."""
    db = _Db()
    state = _SharedState()
    monkeypatch.setattr(ReferenceCache, "_load", lambda self, conn, loader: loader(db))
    stamps = iter([])

    def set_stamps(*values):
        nonlocal stamps
        stamps = iter(values)

    monkeypatch.setattr(ReferenceCache, "_read_stamp", lambda self, conn: next(stamps))
    monkeypatch.setattr(reference_cache, "CHECK_INTERVAL_SECONDS", 0)
    return state, db, set_stamps


class TestFreshness:
    def test_unchanged_tables_keep_the_cache(self, shared):
        state, db, set_stamps = shared
        set_stamps((("all_pokemon", 5),), (("all_pokemon", 5),))
        for _ in range(2):
            cache = ReferenceCache(db, state)
            cache.ensure_fresh()
            cache.pokemon_by_id(25)
        assert db.reads["AllPokemon"] == 1

    def test_a_write_to_a_reference_table_reloads(self, shared):
        state, db, set_stamps = shared
        set_stamps((("all_pokemon", 5),), (("all_pokemon", 6),))
        for _ in range(2):
            cache = ReferenceCache(db, state)
            cache.ensure_fresh()
            cache.pokemon_by_id(25)
        assert db.reads["AllPokemon"] == 2

    def test_a_change_also_drops_memoized_payloads(self, shared):
        state, db, set_stamps = shared
        set_stamps(("a",), ("b",))
        cache = ReferenceCache(db, state)
        cache.ensure_fresh()
        builds = []
        cache.memo_bytes("k", lambda: builds.append(1) or b"x")
        cache.memo_bytes("k", lambda: builds.append(1) or b"x")
        assert len(builds) == 1
        cache.ensure_fresh()
        cache.memo_bytes("k", lambda: builds.append(1) or b"x")
        assert len(builds) == 2

    def test_checks_are_throttled(self, monkeypatch):
        state = _SharedState()
        calls = []
        monkeypatch.setattr(ReferenceCache, "_read_stamp", lambda self, conn: calls.append(1) or ("s",))
        ReferenceCache(_Db(), state).ensure_fresh()
        ReferenceCache(_Db(), state).ensure_fresh()
        assert len(calls) == 1


class TestConnections:
    def test_cache_hits_never_touch_the_connection(self, shared):
        state, db, set_stamps = shared
        set_stamps(("s",))
        ReferenceCache(db, state).pokemon_by_id(25)
        before = db.connections
        monkeypatch_free = ReferenceCache(db, state)
        monkeypatch_free.pokemon_by_id(26)
        monkeypatch_free.version_by_name("red")  # a different section: one more checkout
        assert db.connections == before + 1

    def test_loads_use_the_callers_connection_taken_before_the_lock(self, monkeypatch):
        """No pooled connection is ever requested while the cache lock is held."""
        state = _SharedState()
        seen = []

        class _LockCheckingDb(_Db):
            def connection(self):
                # RLock has no public "held" flag; a non-blocking acquire from
                # another thread tells us whether someone holds it.
                result = []

                def probe():
                    got = state.lock.acquire(blocking=False)
                    if got:
                        state.lock.release()
                    result.append(got)

                t = threading.Thread(target=probe)
                t.start()
                t.join()
                seen.append(result[0])
                return super().connection()

        db = _LockCheckingDb()
        monkeypatch.setattr(ReferenceCache, "_load", lambda self, conn, loader: loader(db))
        monkeypatch.setattr(ReferenceCache, "_read_stamp", lambda self, conn: ("s",))
        cache = ReferenceCache(db, state)
        cache.ensure_fresh()
        cache.pokemon_by_id(25)
        assert seen and all(seen)  # every checkout happened with the lock free


class TestBoundedGrowth:
    def test_memo_evicts_oldest_past_the_byte_budget(self, monkeypatch):
        monkeypatch.setattr(reference_cache, "MEMO_ENTRY_OVERHEAD_BYTES", 0)
        monkeypatch.setattr(reference_cache, "MEMO_BUDGET_BYTES", 10)
        cache = ReferenceCache(_Db(), _SharedState())
        cache.memo_bytes("a", lambda: b"123456")
        cache.memo_bytes("b", lambda: b"123456")
        rebuilt = []
        cache.memo_bytes("b", lambda: rebuilt.append("b") or b"123456")
        cache.memo_bytes("a", lambda: rebuilt.append("a") or b"123456")
        assert rebuilt == ["a"]

    def test_tiny_payloads_are_capped_by_count(self, monkeypatch):
        monkeypatch.setattr(reference_cache, "MEMO_MAX_ENTRIES", 3)
        state = _SharedState()
        cache = ReferenceCache(_Db(), state)
        for i in range(10):
            cache.memo_bytes(i, lambda: b"[]")
        assert len(state.memo) == 3

    def test_unknown_versions_are_not_cached(self, shared):
        state, db, set_stamps = shared
        set_stamps(("s",))
        cache = ReferenceCache(db, state)
        assert cache.routes_for_version(99999) == []
        assert not any(k.startswith("routes:") for k in state.sections)
        assert [r.name for r in cache.routes_for_version(12)] == ["route-201"]
        assert "routes:12" in state.sections


def test_test_doubles_get_an_unshared_cache():
    first, second = _Db(), _Db()
    assert reference_data(first) is not reference_data(second)
    reference_data(first).pokemon_by_id(25)
    reference_data(first).pokemon_by_id(25)
    # Never cached across calls, so one test's rows can't leak into another.
    assert first.reads["AllPokemon"] == 2
    assert "AllPokemon" not in second.reads


def test_peek_only_reads_loaded_sections(shared, monkeypatch):
    state, db, set_stamps = shared
    monkeypatch.setattr(reference_cache, "_shared", {"engine": state})
    assert reference_cache.peek_pokemon(25) is None
    assert "AllPokemon" not in db.reads
    ReferenceCache(db, state).pokemon_by_id(25)
    assert reference_cache.peek_pokemon(25).name == "pikachu"
    assert db.reads["AllPokemon"] == 1
