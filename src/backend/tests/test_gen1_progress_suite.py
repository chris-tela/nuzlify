"""Gen 1 route progress over many generated saves.

Real Gen 1 fixtures are nearly all finished games, so they can't show that
each trainer, each badge, or a half-finished run comes out right. These tests
write saves with PKHeX instead:

- every trainer flag in the Red/Blue and Yellow tables, one save each;
- every flag that is *not* a trainer, all set at once, counts for nothing;
- every badge alone marks its own gym;
- random mid-game runs (Hypothesis): the timeline ends at the furthest proven
  place, every beaten trainer and badge shows, and only the routes in between
  with nothing to show are asked.

PKHeX has no Gen 1 flag names, so these prove the pipeline (save bytes ->
flags -> routes -> timeline), not the flag numbering itself. The numbering is
checked against the real saves' badges (test_gen1_trainer_progress.py).
Route order and route rows come from the app's snapshot
(tests/data/route_names_<group>.json, exported from the local DB).
"""
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

import pytest
from hypothesis import HealthCheck, given, settings
from hypothesis import strategies as st

from api.gym_slots import gym_slot
from api.route_progress_inference import InferredRoute, infer_routes
from api.seen_candidates import route_timeline
from api.trainer_routes import trainer_slugs
from tests import app_parse, savegen
from tests.savegen import MonSpec

DATA = Path(__file__).parent / "data"
GROUPS = {"red-blue": ("RD", "red"), "yellow": ("YW", "yellow")}

# The app's Gym rows for Red/Blue/Yellow (same in all three), by gym number.
GYMS = [("Boulder", "Pewter City", "Brock"), ("Cascade", "Cerulean City", "Misty"),
        ("Thunder", "Vermilion City", "Lt. Surge"), ("Rainbow", "Celadon City", "Erika"),
        ("Soul", "Fuchsia City", "Koga"), ("Marsh", "Saffron City", "Sabrina"),
        ("Volcano", "Cinnabar Island", "Blaine"), ("Earth", "Viridian City", "Giovanni")]


def _context(group: str):
    """(ordered, parents, route names) the way the router's _route_context builds them."""
    snap = json.loads((DATA / f"route_names_{group}.json").read_text(encoding="utf-8"))[GROUPS[group][1]]
    ordered = snap["ordered"]
    by_lower = {s.lower(): s for s in ordered}
    parents = {name: by_lower[r["derives_from"].lower()] for name, r in snap["routes"].items()
               if r["derives_from"] and name not in ordered and r["derives_from"].lower() in by_lower}
    return ordered, parents, set(snap["routes"])


def _first(ordered):
    pos: dict[str, int] = {}
    for i, s in enumerate(ordered):
        pos.setdefault(s, i)
    return pos


def _save(group: str):
    sav = savegen.blank(GROUPS[group][0])
    sav.add_party(MonSpec(species=16, level=5))
    sav.add_box(MonSpec(species=19, level=3), 0, 0)
    return sav


def _parse(sav, path):
    sav.export(path)
    return app_parse.parse(path)


def _gyms(badges: list[str], ordered: list[str]) -> dict[str, str]:
    by_badge = {b: (town, leader) for b, town, leader in GYMS}
    return {gym_slot(by_badge[b][0], ordered): f"{b} Badge from {by_badge[b][1]}" for b in badges}


@pytest.mark.savegen
@pytest.mark.parametrize("group", GROUPS)
def test_every_trainer_flag_alone_marks_only_its_route(tmp_path, group):
    table = trainer_slugs(group)
    totals = Counter(table.values())
    sav = _save(group)
    wrong = []
    for flag, slug in table.items():
        sav.set_flag(flag)
        got = infer_routes(_parse(sav, tmp_path / "s.sav"), group, None)
        sav.set_flag(flag, False)
        if got != [InferredRoute(slug, 1, totals[slug], totals[slug] == 1)]:
            wrong.append((flag, slug, got))
    assert wrong == []


@pytest.mark.savegen
@pytest.mark.parametrize("group", GROUPS)
def test_every_route_cleared_when_all_its_trainers_are_beaten(tmp_path, group):
    table = trainer_slugs(group)
    sav = _save(group)
    for flag in table:
        sav.set_flag(flag)
    got = infer_routes(_parse(sav, tmp_path / "s.sav"), group, None)
    assert sorted(r.slug for r in got) == sorted(set(table.values()))
    assert all(r.cleared and r.defeated == r.total for r in got)


@pytest.mark.savegen
@pytest.mark.parametrize("group", GROUPS)
def test_flags_that_are_not_trainers_count_for_nothing(tmp_path, group):
    """Story events, items, the legendary birds, Mewtwo: every other flag set at once."""
    table = trainer_slugs(group)
    sav = _save(group)
    for n in range(sav.flag_count):
        if n not in table:
            sav.set_flag(n)
    assert infer_routes(_parse(sav, tmp_path / "s.sav"), group, None) == []


@pytest.mark.savegen
@pytest.mark.parametrize("group", GROUPS)
@pytest.mark.parametrize("bit", range(8))
def test_each_badge_alone_ends_the_timeline_at_its_gym(tmp_path, group, bit):
    ordered, parents, names = _context(group)
    sav = _save(group)
    sav.set_badges(1 << bit)
    save = _parse(sav, tmp_path / "s.sav")
    assert save.trainer.badges == [GYMS[bit][0]]
    gyms = _gyms(save.trainer.badges, ordered)
    timeline = route_timeline(ordered, parents, {}, set(), set(), names, gyms)
    slot = gym_slot(GYMS[bit][1], ordered)
    assert slot is not None
    assert timeline[-1] == {"slug": slot, "status": "gym", "keys": [], "label": gyms[slot]}
    assert all(e["status"] == "attention" for e in timeline[:-1])


def _runs(group: str):
    """A run up to a random story point: some of the trainers and badges before it."""
    ordered, _, _ = _context(group)
    pos = _first(ordered)
    table = trainer_slugs(group)
    trainer_pos = {f: pos[s] for f, s in table.items()}
    gym_pos = {i: pos[gym_slot(town, ordered)] for i, (_, town, _) in enumerate(GYMS)}

    @st.composite
    def run(draw):
        k = draw(st.integers(0, len(ordered) - 1))
        flags = sorted(f for f, p in trainer_pos.items() if p <= k)
        gyms = sorted(i for i, p in gym_pos.items() if p <= k)
        return (draw(st.lists(st.sampled_from(flags), unique=True)) if flags else [],
                draw(st.lists(st.sampled_from(gyms), unique=True)) if gyms else [])
    return run()


def _check_run(tmp_path, group, flags, badge_bits):
    ordered, parents, names = _context(group)
    pos = _first(ordered)
    table = trainer_slugs(group)
    sav = _save(group)
    for f in flags:
        sav.set_flag(f)
    sav.set_badges(sum(1 << b for b in badge_bits))
    save = _parse(sav, tmp_path / "s.sav")

    inferred = infer_routes(save, group, None)
    beaten = Counter(table[f] for f in flags)
    assert {r.slug: r.defeated for r in inferred} == dict(beaten)

    gyms = _gyms(save.trainer.badges, ordered)
    timeline = route_timeline(ordered, parents, {}, {r.slug for r in inferred}, set(), names, gyms)
    proven = {parents.get(s, s) for s in beaten} | set(gyms)
    if not proven:
        assert timeline == []
        return
    furthest = max(pos[s] for s in proven)
    slugs = [e["slug"] for e in timeline]
    assert len(slugs) == len(set(slugs))
    # The timeline reaches the furthest proven place; a trainer place
    # without wild Pokémon there sets the reach but gets no row.
    pos_last = max(i for i, s in enumerate(ordered[:furthest + 1]) if s == slugs[-1])
    assert all(pos[s] <= furthest for s in slugs) and pos_last <= furthest
    status = {e["slug"]: e["status"] for e in timeline}
    for s in gyms:
        assert status[s] == "gym"
    offerable = names | set(parents.values())
    # Beaten trainers only set how far the timeline goes: a trainer route
    # with wild Pokémon is offered as Seen, one without is left out.
    for s in {parents.get(s, s) for s in beaten} - set(gyms):
        assert status.get(s) == ("attention" if s in offerable else None)
    asked = [s for s in dict.fromkeys(ordered[:furthest + 1]) if s not in gyms and s in offerable]
    assert [e["slug"] for e in timeline if e["status"] == "attention"] == asked


@pytest.mark.savegen
@pytest.mark.parametrize("group", GROUPS)
def test_random_mid_game_runs(tmp_path, group):
    @settings(max_examples=1000, deadline=None, suppress_health_check=[HealthCheck.function_scoped_fixture])
    @given(_runs(group))
    def check(run):
        _check_run(tmp_path, group, *run)
    check()


@pytest.mark.savegen
def test_run_to_brock_with_one_route_3_trainer(tmp_path):
    """The worked example from the import screen: Route 1, 2, Viridian Forest asked."""
    _check_run(tmp_path, "red-blue", [994], [0])
