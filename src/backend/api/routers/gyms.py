"""
Gym management router.
Handles gym progression and trainer data.
"""
import logging

from fastapi import APIRouter, HTTPException, Depends, Request, status
from sqlalchemy.orm import Session, joinedload
from ..utils import verify_game_file
from ...db import models
from ...db.reference_cache import reference_data
from ..dependencies import get_db, get_current_user
from ..daily_game_cap import guard_game_data
from ..rate_limits import data_read_limit
from ..schemas import GymProgressResponse, TrainerResponse

router = APIRouter()
logger = logging.getLogger(__name__)


def _gym_sort_key(gym: dict):
    # gym_number ascending with NULLs last (Postgres' ASC order), then id.
    number = gym["gym_number"]
    return (number is None, number or 0, gym["id"])


def _load_gyms(session: Session) -> dict:
    """Every gym as a response dict (trainer hydrated), grouped by game_name."""
    from .trainers import _hydrate_trainer_pokemon_types

    db_gyms = session.query(models.Gym).options(joinedload(models.Gym.trainer)).all()
    by_game: dict[str, list[dict]] = {}
    for gym in db_gyms:
        trainer = None
        if gym.trainer_id and gym.trainer:
            try:
                hydrated = _hydrate_trainer_pokemon_types([gym.trainer], session)
                trainer = TrainerResponse.model_validate(hydrated[0]).model_dump(mode="json")
            except Exception:
                # One malformed roster must not take down every game's gyms.
                logger.warning(
                    "Gym %s: trainer %s failed validation; serving the gym without it",
                    gym.id, gym.trainer_id, exc_info=True,
                )
        by_game.setdefault(gym.game_name, []).append({
            "id": gym.id,
            "gym_number": gym.gym_number,
            "gym_path": gym.gym_path,
            "badge_path": gym.badge_path,
            "location": gym.location,
            "trainer_name": gym.trainer_name,
            "trainer_image": gym.trainer_image,
            "badge_name": gym.badge_name,
            "badge_type": gym.badge_type,
            "pokemon": gym.pokemon,
            "gym_subtype": gym.gym_subtype,
            "difficulty": gym.difficulty,
            "trainer_id": gym.trainer_id,
            "trainer": trainer,
        })
    for gyms in by_game.values():
        gyms.sort(key=_gym_sort_key)
    return by_game


def _gyms_for(db: Session, game_names: list[str]) -> list[dict]:
    """Cached gym dicts for these games, ordered by gym_number then id (copies)."""
    by_game = reference_data(db).gym_rows(_load_gyms)
    gyms = [dict(g) for name in dict.fromkeys(game_names) for g in by_game.get(name, ())]
    gyms.sort(key=_gym_sort_key)
    return gyms


def get_trainer_data_filename(game_name: str) -> str:
    """
    Map game_name to the corresponding trainer_data JSON filename.
    Uses naming convention from scrape/trainer_data directory.
    """
    game_name_lower = game_name.lower()
    
    # Map game names to trainer_data filenames
    trainer_data_map = {
        'red': 'red-blue_trainers.json',
        'blue': 'red-blue_trainers.json',
        'yellow': 'yellow_trainers.json',
        'gold': 'gold-silver_trainers.json',
        'silver': 'gold-silver_trainers.json',
        'crystal': 'crystal_trainers.json',
        'ruby': 'ruby-sapphire_trainers.json',
        'sapphire': 'ruby-sapphire_trainers.json',
        'emerald': 'ruby-sapphire_trainers.json',  # Emerald uses same as Ruby/Sapphire
        'firered': 'firered-leafgreen_trainers.json',
        'leafgreen': 'firered-leafgreen_trainers.json',
        'diamond': 'diamond-pearl_trainers.json',
        'pearl': 'diamond-pearl_trainers.json',
        'platinum': 'platinum_trainers.json',
        'heartgold': 'heartgold-soulsilver_trainers.json',
        'soulsilver': 'heartgold-soulsilver_trainers.json',
        'black': 'black-white_trainers.json',
        'white': 'black-white_trainers.json',
        'black-2': 'black-white-2_trainers.json',
        'white-2': 'black-white-2_trainers.json',
        'x': 'x-y_trainers.json',
        'y': 'x-y_trainers.json',
        'omega-ruby': 'omega-ruby-alpha-sapphire_trainers.json',
        'alpha-sapphire': 'omega-ruby-alpha-sapphire_trainers.json',
        'sun': 'sun-moon_trainers.json',
        'moon': 'sun-moon_trainers.json',
        'ultra-sun': 'ultra-sun-ultra-moon_trainers.json',
        'ultra-moon': 'ultra-sun-ultra-moon_trainers.json',
        'brilliant-diamond': 'brilliant-diamond-shining-pearl_trainers.json',
        'shining-pearl': 'brilliant-diamond-shining-pearl_trainers.json',
    }
    
    return trainer_data_map.get(game_name_lower, f'{game_name_lower}_trainers.json')


def get_game_names_for_trainer_data(trainer_data_filename: str) -> list[str]:
    """
    Get all game names that use the same trainer_data file.
    """
    trainer_data_to_games = {
        'red-blue_trainers.json': ['red', 'blue'],
        'yellow_trainers.json': ['yellow'],
        'gold-silver_trainers.json': ['gold', 'silver'],
        'crystal_trainers.json': ['crystal'],
        'ruby-sapphire_trainers.json': ['ruby', 'sapphire', 'emerald'],
        'firered-leafgreen_trainers.json': ['firered', 'leafgreen'],
        'diamond-pearl_trainers.json': ['diamond', 'pearl'],
        'platinum_trainers.json': ['platinum'],
        'heartgold-soulsilver_trainers.json': ['heartgold', 'soulsilver'],
        'black-white_trainers.json': ['black', 'white'],
        'black-white-2_trainers.json': ['black-2', 'white-2'],
        'x-y_trainers.json': ['x', 'y'],
        'omega-ruby-alpha-sapphire_trainers.json': ['omega-ruby', 'alpha-sapphire'],
        'sun-moon_trainers.json': ['sun', 'moon'],
        'ultra-sun-ultra-moon_trainers.json': ['ultra-sun', 'ultra-moon'],
        'brilliant-diamond-shining-pearl_trainers.json': ['brilliant-diamond', 'shining-pearl'],
    }
    
    return trainer_data_to_games.get(trainer_data_filename, [])


def resolve_shared_game_names(game_name: str) -> list[str]:
    """
    Game names whose gyms should be treated as the same set as `game_name`.

    Games not in the trainer_data maps (rom hacks such as Unbound) share their
    gyms with nobody, so they fall back to just themselves. Without this the
    lookup yields an empty list and every `game_name.in_(...)` filter matches
    nothing, which silently hides the game's gyms.
    """
    shared = get_game_names_for_trainer_data(get_trainer_data_filename(game_name))
    return shared or [game_name]


def gym_game_names(db: Session, game_name: str) -> list[str]:
    """Game names to read gyms from, preferring the game's own rows.

    resolve_shared_game_names() groups the versions that share one trainer_data
    file. For trainers that is right; for gyms it is too wide. Every mainline
    version stores its own gym rows, so including a sibling's returns each gym
    two or three times and leaves which one wins to row order.

    Usually the duplicates are identical and it goes unnoticed. It does not for
    Emerald, which shares a file with Ruby and Sapphire but has its own leaders:
    its eighth is Juan where theirs is Wallace, and several others field
    different teams. Emerald could therefore show Ruby's gyms.

    The shared set remains the fallback for a game with no gym rows of its own.
    """
    has_own = game_name in reference_data(db).gym_rows(_load_gyms)
    return [game_name] if has_own else resolve_shared_game_names(game_name)



@router.get("/game-files/{game_file_id}/gym-progress")
def get_gym_progress(game_file_id: int, user: models.User = Depends(get_current_user),  db: Session = Depends(get_db)):
    
    game_file = verify_game_file(game_file_id, user, db)

    return {"Progress": game_file.gym_progress}

@router.get("/game-files/{game_file_id}/upcoming-gyms", response_model=GymProgressResponse)
def get_upcoming_gyms(game_file_id: int, user: models.User = Depends(get_current_user),  db: Session = Depends(get_db)):
    
    game_file = verify_game_file(game_file_id, user, db)

    gym_progress_value = getattr(game_file, 'gym_progress', None)
    gym_progress = list(gym_progress_value) if gym_progress_value is not None else []
    total_gyms = len(gym_progress)

    shared_game_names = gym_game_names(db, str(game_file.game_name))

    upcoming_gyms = [
        gym for gym in _gyms_for(db, shared_game_names)
        if gym["gym_number"] is not None and gym["gym_number"] > total_gyms
    ]

    progress = {
        "gym_progress": gym_progress,
        "upcoming_gyms": upcoming_gyms
    }

    return GymProgressResponse.model_validate(progress)
    

@router.post("/game-files/{game_file_id}/add-gym/{gym_number}", status_code=201)
def add_gym(game_file_id: int, gym_number: int, user: models.User = Depends(get_current_user),  db: Session = Depends(get_db)):

    game_file = verify_game_file(game_file_id, user, db)

    # get gyms completed
    gym_progress_value = getattr(game_file, 'gym_progress', None)
    gym_progress = list(gym_progress_value) if gym_progress_value is not None else []
    total_gyms = len(gym_progress)

    # Idempotent: if this gym was already added, return it instead of rejecting.
    existing = next((g for g in gym_progress if str(g.get("gym_number")) == str(gym_number)), None)
    if existing is not None:
        return {"created": existing}

    if total_gyms + 1 != gym_number:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Error: Must linerally complete gyms!")
    
    shared_game_names = gym_game_names(db, str(game_file.game_name))

    # Dynamic gym cap (16 for Gen 2 games, 8 for most others). Counted over
    # DISTINCT gym_number: games that store one row per difficulty (Unbound) or
    # per paired version would otherwise report a multiple of the real total.
    shared_gyms = _gyms_for(db, shared_game_names)
    max_gyms = len({g["gym_number"] for g in shared_gyms}) or 8
    if total_gyms + 1 > max_gyms:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Only {max_gyms} gyms!")
    
    # Query gyms for any of the game names that share the same trainer_data
    gym = next((g for g in shared_gyms if g["gym_number"] == gym_number), None)

    if gym is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Gym details not found!")

    new_gym = {
        "gym_number": str(gym["gym_number"]),
        "location": str(gym["location"]),
        "badge_name": str(gym["badge_name"])
    }

    gym_progress.append(new_gym)
    setattr(game_file, 'gym_progress', gym_progress)
    db.commit()
    db.refresh(game_file)

    return {"created": new_gym}

    



@router.get("/version/{version_name}/gyms")
@data_read_limit
def get_version_gyms(request: Request, version_name: str, difficulty: str | None = None, db: Session = Depends(get_db)):
    guard_game_data(request, version_name)
    version = reference_data(db).version_by_name(version_name)

    if version is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Version not found!")

    shared_game_names = gym_game_names(db, version_name)
    all_gyms = _gyms_for(db, shared_game_names)

    if difficulty:
        gyms = [g for g in all_gyms if g["difficulty"] == difficulty]
    else:
        gyms = [g for g in all_gyms if g["difficulty"] is None]

    if not gyms and difficulty is None:
        # Games whose gyms are all difficulty-tiered (rom hacks) have no
        # untiered rows, so the filter above returns nothing. Callers that do
        # not care about difficulty — the dashboard badge strip, for instance —
        # still need each gym's badge metadata, which is identical across tiers.
        # Fall back to the first tier, one row per gym number.
        seen: set[int] = set()
        for gym in all_gyms:
            if gym["gym_number"] not in seen:
                seen.add(gym["gym_number"])
                gyms.append(gym)

    return {"gyms": gyms}






