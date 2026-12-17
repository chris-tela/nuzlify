"""Tests for soft-retiring a game version.

BDSP is retired because PokeAPI has no encounter data for it -- our route
tables are a relabelled copy of Diamond's.  Retiring must stop new game files
being created for it without disturbing players who already have one, and
without withdrawing it from features whose data is still sound (the damage
calculator's trainer sets).

So the API withholds nothing: it flags `retired` and lets each caller decide.
"""
from types import SimpleNamespace

import pytest

from backend.api.routers.versions import RETIRED_VERSIONS, get_version, get_versions


class _Column:
    def __init__(self, name):
        self.name = name


class _Table:
    columns = [_Column(n) for n in ("version_id", "version_name", "generation_id")]


def _version(version_id, version_name, generation_id):
    row = SimpleNamespace(version_id=version_id, version_name=version_name,
                          generation_id=generation_id)
    row.__table__ = _Table()
    return row


VERSIONS = [
    _version(1, "red", 1),
    _version(12, "diamond", 4),
    _version(37, "brilliant-diamond", 8),
    _version(38, "shining-pearl", 8),
    _version(100, "unbound", 10),
]


class _Query:
    def __init__(self, rows):
        self._rows = rows

    def all(self):
        return self._rows

    def filter(self, *_args, **_kwargs):
        return self

    def first(self):
        return self._rows[0] if self._rows else None


class _Db:
    def __init__(self, rows):
        self._rows = rows

    def query(self, *_args, **_kwargs):
        return _Query(self._rows)


class TestListEndpoint:
    def test_nothing_is_withheld(self):
        """Callers filter; the endpoint does not decide for them."""
        names = {v["version_name"] for v in get_versions(db=_Db(VERSIONS))}
        assert names == {"red", "diamond", "brilliant-diamond",
                         "shining-pearl", "unbound"}

    def test_retired_games_are_flagged(self):
        flags = {v["version_name"]: v["retired"] for v in get_versions(db=_Db(VERSIONS))}
        assert flags["brilliant-diamond"] is True
        assert flags["shining-pearl"] is True

    def test_live_games_are_not_flagged(self):
        flags = {v["version_name"]: v["retired"] for v in get_versions(db=_Db(VERSIONS))}
        assert flags["red"] is False
        assert flags["diamond"] is False
        assert flags["unbound"] is False

    def test_every_version_carries_the_flag(self):
        """A missing key would make the frontend's `!v.retired` filter pass by luck."""
        assert all("retired" in v for v in get_versions(db=_Db(VERSIONS)))


class TestExistingPlayersKeepAccess:
    @pytest.mark.parametrize("name", sorted(RETIRED_VERSIONS))
    def test_single_version_lookup_still_resolves(self, name):
        """A player with a retired game file must still load its version."""
        result = get_version(version_name=name, db=_Db([_version(37, name, 8)]))
        assert result["version_name"] == name
        assert result["retired"] is True


class TestRetiredSet:
    def test_contains_exactly_the_bdsp_pair(self):
        assert RETIRED_VERSIONS == {"brilliant-diamond", "shining-pearl"}
