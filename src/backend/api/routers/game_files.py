"""
Game file management router.
Handles game file CRUD operations.
"""
from datetime import datetime, timezone
from fastapi import APIRouter, HTTPException, Depends, status, Response
from sqlalchemy.orm import Session
from ...db import models
from ..dependencies import get_db, get_current_user
from ..schemas import GameFileCreate, GameFileResponse, GameFileUpdate
from ..utils import (
    enforce_guest_game_file_limit,
    verify_game_file,
    to_game_file_response,
)

router = APIRouter()

# Used when a player creates a run without naming their trainer.
DEFAULT_TRAINER_NAME = "Trainer"


def normalize_trainer_name(raw: str | None) -> str:
    """Trim a trainer name, falling back to the default when it is blank.

    Every write path goes through this so the column stays NOT NULL and the UI
    never has to render an empty trainer.
    """
    return (raw or "").strip() or DEFAULT_TRAINER_NAME


NOTES_MAX_LENGTH = 4000


def normalize_notes(raw: str) -> str | None:
    """Trim run notes. Blank becomes NULL so existing empty rows stay consistent."""
    text = (raw or "").strip()
    if not text:
        return None
    if len(text) > NOTES_MAX_LENGTH:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Notes cannot exceed {NOTES_MAX_LENGTH} characters",
        )
    return text

@router.post("/", response_model=GameFileResponse, status_code=status.HTTP_201_CREATED)
def create_game_file(
    gamefile: GameFileCreate,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Create a new game file for the current user."""
    enforce_guest_game_file_limit(user, db)

    # Trainer name is optional; fall back to a default so the column stays NOT NULL.
    trainer_name = normalize_trainer_name(gamefile.trainer_name)

    # Validate game name
    game_name = gamefile.game_name.strip()
    if not game_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Game name cannot be empty"
        )
    
    # Create new game file
    variant = (gamefile.romhack_variant or "").strip().lower() or None
    if variant and variant not in {"complete", "classic"}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="romhack_variant must be complete or classic")
    if game_name in {"renegade-platinum", "blaze-black-2-redux", "volt-white-2-redux",
                     "sacred-gold", "storm-silver"} and variant is None:
        variant = "complete"

    new_game_file = models.GameFiles(
        user_id=user.id,
        trainer_name=trainer_name,
        game_name=game_name,
        starter_selected=gamefile.starter_pokemon,
        romhack_variant=variant,
        gym_progress=[],
        route_progress=[]
    )
    
    db.add(new_game_file)
    db.commit()
    db.refresh(new_game_file)
    
    return to_game_file_response(new_game_file)

# get list of game files for a given user
@router.get("/", response_model = list[GameFileResponse], status_code = status.HTTP_200_OK)
def get_game_files(
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    
    # get current users list of game files, most recently accessed first
    game_files = (
        db.query(models.GameFiles)
        .filter(models.GameFiles.user_id == user.id)
        .order_by(models.GameFiles.last_accessed.desc().nulls_last(), models.GameFiles.id.desc())
        .all()
    )

    if game_files is None:
        raise HTTPException(404, "No game files associated with user!")
    # return list of game files
    return [to_game_file_response(gf) for gf in game_files]

# get game file 
@router.get("/{game_file_id}", response_model = GameFileResponse, status_code = status.HTTP_200_OK)
def get_game_file(game_file_id: int, user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)):

    game_file = db.query(models.GameFiles).filter(models.GameFiles.id == game_file_id).first()

    # Same response for missing and not-yours; see verify_game_file().
    if game_file is None or game_file.user_id != user.id:
        raise HTTPException(404, "Game File not found!")

    return to_game_file_response(game_file)
        

@router.put("/{game_file_id}", response_model=GameFileResponse, status_code=status.HTTP_200_OK)
def update_game_file(
    game_file_id: int,
    update: GameFileUpdate,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update a game file (trainer name, game name, or starter_pokemon)."""
    game_file = db.query(models.GameFiles).filter(models.GameFiles.id == game_file_id).first()
    # Same response for missing and not-yours; see verify_game_file().
    if game_file is None or game_file.user_id != user.id:
        raise HTTPException(status_code=404, detail="Game File not found!")
    if update.trainer_name is not None:
        game_file.trainer_name = normalize_trainer_name(update.trainer_name)
    if update.game_name is not None:
        game_file.game_name = update.game_name.strip()
    if update.starter_pokemon is not None:
        game_file.starter_selected = update.starter_pokemon.strip() or None
    if update.romhack_variant is not None:
        variant = update.romhack_variant.strip().lower() or None
        if variant and variant not in {"complete", "classic"}:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="romhack_variant must be complete or classic")
        game_file.romhack_variant = variant
    if update.notes is not None:
        game_file.notes = normalize_notes(update.notes)
    db.commit()
    db.refresh(game_file)
    return to_game_file_response(game_file)


@router.patch("/{game_file_id}/access", status_code=status.HTTP_204_NO_CONTENT)
def access_game_file(
    game_file_id: int,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Record that the user accessed this game file."""
    game_file = verify_game_file(game_file_id, user, db)
    game_file.last_accessed = datetime.now(timezone.utc)
    db.commit()


@router.delete("/{game_file_id}")
def delete_game_file(game_file_id: int, user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)):

    # make sure game file exists

    game_file = db.query(models.GameFiles).filter(models.GameFiles.id == game_file_id).first()

    # Same response for missing and not-yours; see verify_game_file().
    if game_file is None or game_file.user_id != user.id:
        raise HTTPException(status_code=404, detail="Game File not found!")

    db.delete(game_file)
    db.commit()


    return Response(status_code=status.HTTP_204_NO_CONTENT)

