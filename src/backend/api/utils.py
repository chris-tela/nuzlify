from ..db import models
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from .schemas import GameFileResponse


# helper functions

def verify_game_file(game_file_id: int, user: models.User, db: Session) -> models.GameFiles:

    game_file = db.query(models.GameFiles).filter(models.GameFiles.id == game_file_id).first()

    # Answer identically whether the row is missing or belongs to someone else.
    # A distinct 403 would confirm that an id exists, letting any authenticated
    # caller walk the sequential ids and count the game files in the system.
    if game_file is None or game_file.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Game File not found!")

    return game_file


def to_game_file_response(game_file: models.GameFiles) -> GameFileResponse:
    """Map legacy DB column starter_selected to starter_pokemon response field."""
    response = GameFileResponse.model_validate(game_file)
    if response.starter_pokemon is None:
        response.starter_pokemon = game_file.starter_selected
    return response


# Guests are capped so the anonymous tier can't be used as unlimited storage.
GUEST_MAX_GAME_FILES = 4


def enforce_guest_game_file_limit(user: models.User, db: Session) -> None:
    """Stop a guest from exceeding their game file allowance.

    Every path that creates a GameFiles row must call this. The check used to
    live inline in the create endpoint, so importing a save created a second
    creation path that skipped it entirely.
    """
    if not getattr(user, "is_guest", False):
        return

    game_file_count = db.query(models.GameFiles).filter(
        models.GameFiles.user_id == user.id
    ).count()

    if game_file_count >= GUEST_MAX_GAME_FILES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Create an account to create more game files!",
        )
