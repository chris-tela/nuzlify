"""Paired versions before the user picks one.

parse-save runs before the version picker, so its route context has to cover
both versions. Checked 2026-11-16 against the local DB: every pair has the
same locations_ordered, and the only route rows that differ are HeartGold's
and SoulSilver's Embedded Tower rooms (Sun/Moon's Route 17 too, out of scope).
"""
from __future__ import annotations

from types import SimpleNamespace

from backend.api.routers.save_import import _route_context
from backend.api.seen_candidates import route_timeline

ORDER = ["ecruteak-city", "embedded-tower", "johto-route-47"]
ROUTES = {
    1: [("embedded-tower-kyogre-room", "embedded-tower"), ("embedded-tower-rayquaza-room", "embedded-tower")],
    2: [("embedded-tower-groundon-room", "embedded-tower"), ("embedded-tower-rayquaza-room", "embedded-tower")],
}


class _Db:
    """heartgold (1) and soulsilver (2); ``in_`` filters are honoured by
    returning only the versions/routes the query names."""

    def __init__(self):
        self.versions = [SimpleNamespace(version_id=1, version_name="heartgold", locations_ordered=ORDER),
                         SimpleNamespace(version_id=2, version_name="soulsilver", locations_ordered=ORDER)]

    def query(self, model):
        self.model = model.__name__
        self.crit = []
        return self

    def filter(self, *crit):
        self.crit += crit
        return self

    def _wanted(self):
        vals = set()
        for c in self.crit:
            right = getattr(c, "right", None)
            v = getattr(right, "value", None)
            if v is None and hasattr(right, "clauses"):
                v = [getattr(x, "value", None) for x in right.clauses]
            vals |= set(v if isinstance(v, (list, tuple)) else [v])
        return vals

    def all(self):
        want = self._wanted()
        if self.model == "Version":
            return [v for v in self.versions if v.version_name in want]
        ids = want or {1, 2}
        return [SimpleNamespace(name=n, derives_from=p) for vid in sorted(ids) if vid in ROUTES for n, p in ROUTES[vid]]

    def first(self):
        rows = self.all()
        return rows[0] if rows else None


def test_soulsilver_room_is_known_before_the_version_is_picked():
    ordered, parents, names = _route_context(["heartgold", "soulsilver"], _Db())
    assert ordered == ORDER
    assert parents["embedded-tower-groundon-room"] == "embedded-tower"
    assert parents["embedded-tower-kyogre-room"] == "embedded-tower"
    assert {"embedded-tower-groundon-room", "embedded-tower-kyogre-room"} <= names


def test_a_soulsilver_groudon_marks_embedded_tower_caught():
    ordered, parents, names = _route_context(["heartgold", "soulsilver"], _Db())
    timeline = route_timeline(ordered, parents, {"embedded-tower-groundon-room": ["k1"]}, set(), set(), names)
    assert {"slug": "embedded-tower", "status": "caught", "keys": ["k1"]} in timeline


def test_one_version_still_works():
    ordered, parents, names = _route_context(["heartgold"], _Db())
    assert "embedded-tower-groundon-room" not in parents and "embedded-tower-kyogre-room" in parents
