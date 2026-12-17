"""Guests are capped at GUEST_MAX_GAME_FILES game files.

Every path that creates a GameFiles row must enforce the cap. The cap used to
live inline in the create endpoint only, so importing a save bypassed it.
"""
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from backend.api.routers.save_import import create_from_save
from backend.api.utils import GUEST_MAX_GAME_FILES, enforce_guest_game_file_limit


class _FakeQuery:
    def __init__(self, count):
        self._count = count

    def filter(self, *args, **kwargs):
        return self

    def count(self):
        return self._count


class _FakeDB:
    """Minimal stand-in supporting db.query(...).filter(...).count()."""

    def __init__(self, game_file_count=0):
        self._count = game_file_count
        self.added = []
        self.committed = False

    def query(self, *args, **kwargs):
        return _FakeQuery(self._count)

    def add(self, obj):
        self.added.append(obj)

    def flush(self):
        pass

    def commit(self):
        self.committed = True

    def refresh(self, obj):
        pass


def _user(is_guest):
    return SimpleNamespace(id=1, is_guest=is_guest)


def _preview(**overrides):
    data = {
        "generation": 5,
        "game": "Black/White",
        "compatible_versions": ["black", "white"],
        "trainer_name": "David",
        "badges": [],
        "pokemon": [],
    }
    data.update(overrides)
    return SimpleNamespace(**data)


# The shared helper

@pytest.mark.parametrize("count", [0, 1, GUEST_MAX_GAME_FILES - 1])
def test_guest_under_the_cap_is_allowed(count):
    enforce_guest_game_file_limit(_user(True), _FakeDB(count))


@pytest.mark.parametrize(
    "count", [GUEST_MAX_GAME_FILES, GUEST_MAX_GAME_FILES + 3]
)
def test_guest_at_or_over_the_cap_is_blocked(count):
    with pytest.raises(HTTPException) as exc:
        enforce_guest_game_file_limit(_user(True), _FakeDB(count))
    assert exc.value.status_code == 403
    assert "Create an account" in exc.value.detail


def test_registered_user_is_never_capped():
    enforce_guest_game_file_limit(_user(False), _FakeDB(GUEST_MAX_GAME_FILES * 10))


def test_user_without_is_guest_attribute_is_treated_as_registered():
    enforce_guest_game_file_limit(
        SimpleNamespace(id=1), _FakeDB(GUEST_MAX_GAME_FILES)
    )


# The save-import path

def test_create_from_save_blocks_a_guest_at_the_cap():
    request = SimpleNamespace(game_name="black", parsed_preview=_preview())
    db = _FakeDB(GUEST_MAX_GAME_FILES)

    with pytest.raises(HTTPException) as exc:
        create_from_save(request, user=_user(True), db=db)

    assert exc.value.status_code == 403
    assert "Create an account" in exc.value.detail
    assert db.added == [], "no game file should be created once the cap is hit"
    assert not db.committed


def test_create_from_save_rejects_the_guest_before_validating_the_game():
    """The cap is checked up front, so an over-cap guest never gets a 400."""
    request = SimpleNamespace(
        game_name="not-a-real-game", parsed_preview=_preview()
    )

    with pytest.raises(HTTPException) as exc:
        create_from_save(request, user=_user(True), db=_FakeDB(GUEST_MAX_GAME_FILES))

    assert exc.value.status_code == 403
