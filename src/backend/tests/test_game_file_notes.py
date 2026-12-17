import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from backend.api.routers.game_files import normalize_notes
from backend.api.schemas import GameFileUpdate, GameFileResponse


def test_normalize_notes_strips_and_keeps_text():
    assert normalize_notes("  dupes clause  ") == "dupes clause"


def test_normalize_notes_blank_becomes_none():
    assert normalize_notes("") is None
    assert normalize_notes("   ") is None


def test_normalize_notes_rejects_over_max():
    with pytest.raises(HTTPException) as exc:
        normalize_notes("x" * 4001)
    assert exc.value.status_code == 400


def test_game_file_update_accepts_notes():
    update = GameFileUpdate(notes="set mode")
    assert update.notes == "set mode"


def test_game_file_update_rejects_over_max():
    with pytest.raises(ValidationError):
        GameFileUpdate(notes="x" * 4001)


def test_game_file_update_omitted_notes_is_none():
    update = GameFileUpdate(trainer_name="Ash")
    assert update.notes is None


def test_game_file_response_includes_notes():
    payload = GameFileResponse(
        id=1,
        user_id=1,
        trainer_name="Ash",
        game_name="red",
        notes="shiny clause",
    )
    assert payload.notes == "shiny clause"
