"""Merge-based update, confirmed route progress and death boxes."""
from __future__ import annotations

import pytest

from api.save_apply import (
    apply_route_progress,
    moved_out_of_death_box,
    rows_in_death_boxes,
    suggest_death_boxes,
)
from api.save_merge import ExistingRow, IncomingMon, plan_merge

ORDERED = ["littleroot-town", "hoenn-route-101", "oldale-town", "hoenn-route-103",
           "hoenn-route-102", "petalburg-city", "oldale-town"]


# Route progress

def test_apply_route_progress_appends_in_story_order():
    out = apply_route_progress([], ["hoenn-route-102", "hoenn-route-101"], ORDERED)
    assert out == ["hoenn-route-101", "hoenn-route-102"]


def test_apply_route_progress_never_removes():
    existing = ["littleroot-town", "petalburg-city"]
    out = apply_route_progress(existing, ["hoenn-route-101"], ORDERED)
    assert out[:2] == existing and "hoenn-route-101" in out


def test_apply_route_progress_no_duplicate_on_reimport():
    once = apply_route_progress([], ["oldale-town"], ORDERED)
    assert apply_route_progress(once, ["oldale-town"], ORDERED) == ["oldale-town"]


def test_sub_area_route_adds_its_parent():
    out = apply_route_progress([], ["granite-cave-b1f"], ["granite-cave-1f"],
                               parents={"granite-cave-b1f": "granite-cave-1f"})
    assert out == ["granite-cave-1f", "granite-cave-b1f"]


# Death boxes

def _mon(key, box, storage="box"):
    return IncomingMon(key, {"save_key": key, "save_box": box, "save_storage": storage})


def test_death_boxes_mark_fainted():
    incoming = [_mon("a", 0), _mon("b", 3), _mon("c", 7), _mon("d", None, "party")]
    assert rows_in_death_boxes(incoming, {3, 7}) == {"b", "c"}


def test_suggest_death_boxes_by_name():
    names = {0: "BOX 1", 1: "Graveyard", 2: "R.I.P.", 3: "rip", 4: "Fainted", 5: "TRIPOD"}
    # "TRIPOD" contains RIP; a box name is a hint the user confirms, not a rule.
    assert suggest_death_boxes(names) == {1, 3, 4, 5}


def test_moved_out_of_death_box_is_asked_not_changed():
    previous = {"a": 3, "b": 3, "c": 1}
    incoming = [_mon("a", 3), _mon("b", 2), _mon("c", 3)]
    assert moved_out_of_death_box(previous, incoming, {3}) == {"b"}
    # The plan itself never changes a Fainted row's status.
    plan = plan_merge([ExistingRow(1, "b", "zubat", "Fainted")],
                      [IncomingMon("b", {"name": "zubat", "status": "Stored"})], {}, {})
    assert "status" not in plan.update[0][1]


# Merge additions

def _row(id, key, poke_id=41, level=10, caught_on=None, route_source=None, status="Party"):
    return ExistingRow(id=id, save_key=key, name="zubat", status=status, caught_on=caught_on,
                       route_source=route_source, poke_id=poke_id, level=level)


def _incoming(key, poke_id=41, level=10, **extra):
    return IncomingMon(key, {"save_key": key, "name": "zubat", "poke_id": poke_id, "level": level,
                             "status": "Party", **extra})


def test_keyless_rows_from_old_imports_are_adopted_not_duplicated():
    existing = [_row(1, None, poke_id=41, level=12), _row(2, None, poke_id=25, level=5)]
    incoming = [_incoming("pid:a", poke_id=42, level=22), _incoming("pid:b", poke_id=129, level=3)]
    plan = plan_merge(existing, incoming, {}, {}, adopt_keyless=True)
    assert [i for i, _ in plan.low_confidence] == [1]  # Golbat adopts the Zubat row, for the user to confirm
    assert plan.low_confidence[0][1]["save_key"] == "pid:a"
    assert [p["poke_id"] for p in plan.create] == [129]
    assert plan.untouched == [2]


def test_adoption_prefers_same_species_then_closest_level():
    existing = [_row(1, None, poke_id=41, level=30), _row(2, None, poke_id=42, level=40),
                _row(3, None, poke_id=41, level=11)]
    plan = plan_merge(existing, [_incoming("pid:a", poke_id=41, level=12)], {}, {}, adopt_keyless=True)
    assert [i for i, _ in plan.low_confidence] == [3]


def test_old_display_text_route_is_replaced_but_slug_is_kept():
    valid = {"hoenn-route-101", "mt-moon-1f"}
    old_text = plan_merge([_row(1, "pid:a", caught_on="Route 101")],
                          [_incoming("pid:a", caught_on="hoenn-route-101")], {}, {}, valid_slugs=valid)
    assert old_text.update[0][1]["caught_on"] == "hoenn-route-101"
    picked = plan_merge([_row(1, "pid:a", caught_on="mt-moon-1f")],
                        [_incoming("pid:a", caught_on="hoenn-route-101")], {}, {}, valid_slugs=valid)
    assert "caught_on" not in picked.update[0][1]


def test_one_to_many_pick_survives_reimport():
    # Last import the user picked B1F; now B1F is done, so the suggestion moves on.
    row = _row(1, "pid:a", caught_on="granite-cave-b1f", route_source="save")
    mon = _incoming("pid:a", caught_on="granite-cave-b2f",
                    route_suggestion={"kind": "one_to_many", "chosen": "granite-cave-b2f",
                                      "slugs": ["granite-cave-1f", "granite-cave-b1f", "granite-cave-b2f"]})
    assert "caught_on" not in plan_merge([row], [mon], {}, {}).update[0][1]


def test_rejected_uncertain_match_creates_new_and_keeps_row():
    from backend.api.routers.save_import import resolve_uncertain

    key = "lc:dv:0000:1:41"
    rows = [_row(1, key, level=20)]  # the save's zubat is lower: a DV look-alike, so it's uncertain
    previews = [{"save_key": key, "name": "zubat", "poke_id": 41, "level": 10, "status": "Party"}]
    plan = plan_merge(rows, [IncomingMon(key, previews[0])], {}, {})
    updates, creates, gone = resolve_uncertain(plan, rows, previews, rejected={1})
    assert updates == [] and creates == previews and gone == [1]
    updates, creates, gone = resolve_uncertain(plan, rows, previews, rejected=set())
    assert [i for i, _ in updates] == [1] and creates == [] and gone == []


# The endpoint, against the local database (rolled back)

@pytest.fixture
def local_db():
    from sqlalchemy.orm import Session

    from db.database import engine

    if engine.url.host not in ("localhost", "127.0.0.1"):
        pytest.skip("database tests only run against a local database")
    try:
        conn = engine.connect()
    except Exception as e:  # pragma: no cover - no local DB
        pytest.skip(f"no local database: {e}")
    trans = conn.begin()
    session = Session(bind=conn, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        trans.rollback()
        conn.close()


def _emerald_preview(tmp_path, fixture_save, specs):
    from backend.api.save_import import parse_save_file
    from backend.api.schemas import ParsedSavePreview
    from tests import savegen

    sav = savegen.from_template(fixture_save("gen3_emerald_save.sav"))
    sav.clear_party()
    for i, spec in enumerate(specs):
        sav.add_party(spec, slot=i)
    return ParsedSavePreview(**parse_save_file(sav.export(tmp_path / "e.sav")))


@pytest.mark.savegen
@pytest.mark.fixtures
def test_update_never_deletes(tmp_path, fixture_save, local_db):
    """Import, mark one Fainted, re-import: the Fainted row and a hand-entered
    row survive, routes the user set survive, nothing is deleted."""
    from backend.api.routers.save_import import create_from_save, update_from_save
    from backend.api.schemas import CreateFromSaveRequest, UpdateFromSaveRequest
    from backend.db import models
    from tests.savegen import MonSpec

    db = local_db
    user = models.User(username="save-merge-test-user")
    db.add(user)
    db.flush()

    zubats = [MonSpec(species=41, level=10, met_location=0x10, pid=0x1001),
              MonSpec(species=41, level=11, met_location=0x11, pid=0x1002)]
    preview = _emerald_preview(tmp_path, fixture_save, zubats)
    keys = [p.save_key for p in preview.pokemon[:2]]
    gf = create_from_save(
        CreateFromSaveRequest(parsed_preview=preview, game_name="emerald",
                              confirmed_routes={keys[0]: "hoenn-route-101"}),
        user=user, db=db)
    owned = {o.save_key: o for o in db.query(models.OwnedPokemon).filter_by(game_file_id=gf.id)}
    assert owned[keys[0]].caught_on == "hoenn-route-101" and owned[keys[0]].route_source == "save"
    assert "hoenn-route-101" in gf.route_progress  # known matches always apply
    total = len(owned)

    owned[keys[0]].status = models.Status.FAINTED
    owned[keys[1]].caught_on, owned[keys[1]].route_source = "petalburg-city", "user"
    db.add(models.OwnedPokemon(game_file_id=gf.id, poke_id=25, name="pikachu", types=["electric"], level=5,
                               status=models.Status.STORED))
    db.flush()

    # Re-import: the first Zubat evolved, the second is gone from the save.
    preview2 = _emerald_preview(tmp_path, fixture_save, [MonSpec(species=42, level=25, met_location=0x10, pid=0x1001)])
    resp = update_from_save(gf.id, UpdateFromSaveRequest(parsed_preview=preview2), user=user, db=db)

    rows = db.query(models.OwnedPokemon).filter_by(game_file_id=gf.id).all()
    by_key = {o.save_key: o for o in rows}
    assert len(rows) == total + 1  # nothing deleted, nothing duplicated
    assert by_key[keys[0]].name == "golbat" and by_key[keys[0]].status == models.Status.FAINTED
    assert by_key[keys[1]].caught_on == "petalburg-city"
    assert owned[keys[1]].id in resp.possibly_gone
    assert any(o.name == "pikachu" and o.save_key is None for o in rows)


@pytest.mark.savegen
@pytest.mark.fixtures
def test_reset_save_is_refused(tmp_path, fixture_save, local_db):
    from fastapi import HTTPException

    from backend.api.routers.save_import import create_from_save, update_from_save
    from backend.api.schemas import CreateFromSaveRequest, UpdateFromSaveRequest
    from backend.db import models
    from tests.savegen import MonSpec

    db = local_db
    user = models.User(username="save-merge-test-user")
    db.add(user)
    db.flush()
    preview = _emerald_preview(tmp_path, fixture_save, [MonSpec(species=41, level=10, met_location=0x10)])
    gf = create_from_save(CreateFromSaveRequest(parsed_preview=preview, game_name="emerald"), user=user, db=db)
    before = db.query(models.OwnedPokemon).filter_by(game_file_id=gf.id).count()

    other = preview.model_copy(update={"progress": preview.progress.model_copy(update={"tid": preview.progress.tid ^ 1})})
    with pytest.raises(HTTPException) as exc:
        update_from_save(gf.id, UpdateFromSaveRequest(parsed_preview=other), user=user, db=db)
    assert exc.value.status_code == 409
    assert db.query(models.OwnedPokemon).filter_by(game_file_id=gf.id).count() == before


@pytest.mark.savegen
@pytest.mark.fixtures
def test_death_box_choice_not_remembered(tmp_path, fixture_save, local_db):
    """Death boxes are chosen fresh on every import (spec 2026-11-12)."""
    from backend.api.routers.save_import import create_from_save, plan_update_from_save, update_from_save
    from backend.api.save_apply import suggest_death_boxes
    from backend.api.schemas import CreateFromSaveRequest, UpdateFromSaveRequest
    from backend.db import models
    from tests import savegen
    from tests.savegen import MonSpec
    from backend.api.save_import import parse_save_file
    from backend.api.schemas import ParsedSavePreview

    def preview_with_box_mon(level):
        sav = savegen.from_template(fixture_save("gen3_emerald_save.sav"))
        sav.add_box(MonSpec(species=41, level=level, met_location=0x10, pid=0xD00D), box=13, slot=29)
        return ParsedSavePreview(**parse_save_file(sav.export(tmp_path / "e.sav")))

    assert not hasattr(models.GameFiles, "death_boxes")
    db = local_db
    user = models.User(username="save-merge-test-user")
    db.add(user)
    db.flush()
    p1 = preview_with_box_mon(10)
    key = next(p.save_key for p in p1.pokemon if p.save_box == 13 and p.save_slot == 29)
    gf = create_from_save(CreateFromSaveRequest(parsed_preview=p1, game_name="emerald", death_boxes=[13]),
                          user=user, db=db)
    row = db.query(models.OwnedPokemon).filter_by(game_file_id=gf.id, save_key=key).one()
    assert row.status == models.Status.FAINTED

    p2 = preview_with_box_mon(10)
    plan = plan_update_from_save(gf.id, UpdateFromSaveRequest(parsed_preview=p2), user=user, db=db)
    assert plan.death_boxes == sorted(suggest_death_boxes({int(k): v for k, v in p2.box_names.items()}))
    update_from_save(gf.id, UpdateFromSaveRequest(parsed_preview=p2, death_boxes=[13]), user=user, db=db)
    assert db.query(models.OwnedPokemon).filter_by(game_file_id=gf.id, save_key=key).one().status == models.Status.FAINTED


# Import choices: known always applies, seen routes added

def _d2_preview(tmp_path, fixture_save, trainers=(), badges=0):
    """Emerald template, one party Zubat met on Route 101, chosen trainer flags."""
    from backend.api.save_import import parse_save_file
    from backend.api.schemas import ParsedSavePreview
    from tests import savegen
    from tests.savegen import MonSpec

    sav = savegen.from_template(fixture_save("gen3_emerald_save.sav"))
    sav.clear_party()
    sav.add_party(MonSpec(species=41, level=10, met_location=0x10, pid=0x2001), slot=0)
    for n in range(2400 - 0x500):
        if sav.get_flag(0x500 + n):
            sav.set_flag(0x500 + n, False)
    for t in trainers:
        sav.set_flag(0x500 + t)
    if badges:
        sav.set_badges(badges)
    return ParsedSavePreview(**parse_save_file(sav.export(tmp_path / "d2.sav")))


def _d2_user(db):
    from backend.db import models

    user = models.User(username="save-d2-test-user")
    db.add(user)
    db.flush()
    return user


@pytest.mark.savegen
@pytest.mark.fixtures
def test_exact_match_applies_without_confirmation(tmp_path, fixture_save, local_db):
    from backend.api.routers.save_import import create_from_save
    from backend.api.schemas import CreateFromSaveRequest
    from backend.db import models

    preview = _d2_preview(tmp_path, fixture_save)
    key = preview.pokemon[0].save_key
    gf = create_from_save(CreateFromSaveRequest(parsed_preview=preview, game_name="emerald"),
                          user=_d2_user(local_db), db=local_db)
    row = local_db.query(models.OwnedPokemon).filter_by(game_file_id=gf.id, save_key=key).one()
    assert row.caught_on == "hoenn-route-101"
    assert "hoenn-route-101" in gf.route_progress


@pytest.mark.savegen
@pytest.mark.fixtures
def test_inferred_routes_apply_without_confirmation(tmp_path, fixture_save, local_db):
    from backend.api.routers.save_import import create_from_save
    from backend.api.schemas import CreateFromSaveRequest

    preview = _d2_preview(tmp_path, fixture_save, trainers=[318])  # Route 102 trainer
    assert [r.slug for r in preview.inferred_routes] == ["hoenn-route-102"]
    gf = create_from_save(CreateFromSaveRequest(parsed_preview=preview, game_name="emerald"),
                          user=_d2_user(local_db), db=local_db)
    assert "hoenn-route-102" in gf.route_progress


@pytest.mark.savegen
@pytest.mark.fixtures
def test_seen_routes_added(tmp_path, fixture_save, local_db):
    from backend.api.routers.save_import import create_from_save
    from backend.api.schemas import CreateFromSaveRequest

    preview = _d2_preview(tmp_path, fixture_save)
    caught = {p.caught_on for p in preview.pokemon}
    assert "hoenn-route-103" not in caught
    gf = create_from_save(CreateFromSaveRequest(parsed_preview=preview, game_name="emerald",
                                                seen_routes=["hoenn-route-103", "not-a-route"]),
                          user=_d2_user(local_db), db=local_db)
    assert "hoenn-route-103" in gf.route_progress
    assert "not-a-route" not in gf.route_progress


@pytest.mark.savegen
@pytest.mark.fixtures
def test_old_client_choices_still_work(tmp_path, fixture_save, local_db):
    """A cached frontend sends nulls to reject and an explicit inferred list."""
    from backend.api.routers.save_import import create_from_save
    from backend.api.schemas import CreateFromSaveRequest
    from backend.db import models

    preview = _d2_preview(tmp_path, fixture_save, trainers=[46])  # a trainer on pokeemerald map 20
    [inferred] = [r.slug for r in preview.inferred_routes]
    key = preview.pokemon[0].save_key
    others = {p.caught_on for p in preview.pokemon[1:]}
    assert "hoenn-route-101" not in others and inferred not in others
    gf = create_from_save(CreateFromSaveRequest(parsed_preview=preview, game_name="emerald",
                                                confirmed_routes={key: None}, confirmed_inferred=[]),
                          user=_d2_user(local_db), db=local_db)
    row = local_db.query(models.OwnedPokemon).filter_by(game_file_id=gf.id, save_key=key).one()
    assert row.caught_on is None
    assert "hoenn-route-101" not in gf.route_progress
    assert inferred not in gf.route_progress


@pytest.mark.savegen
@pytest.mark.fixtures
def test_beaten_gyms_added_to_route_progress(tmp_path, fixture_save, local_db):
    """All 8 badges: each gym's slot leaves 'upcoming' on the Routes page."""
    from backend.api.routers.save_import import create_from_save
    from backend.api.schemas import CreateFromSaveRequest

    preview = _d2_preview(tmp_path, fixture_save, badges=0xFF)
    assert len(preview.badges) == 8
    gf = create_from_save(CreateFromSaveRequest(parsed_preview=preview, game_name="emerald"),
                          user=_d2_user(local_db), db=local_db)
    for slot in ["rustboro-gym", "dewford-gym", "fortree-gym", "mossdeep-city", "sootopolis-city"]:
        assert slot in gf.route_progress
