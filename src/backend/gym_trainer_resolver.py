"""
Resolve Gym rows to Trainer rows by matching trainer name and optionally comparing pokemon.
Used when gym leaders can be fought outside gym context (e.g. rematches) - pokemon comparison
picks the correct trainer when multiple share the same name.
"""
import re
from difflib import SequenceMatcher
from sqlalchemy.orm import Session
from sqlalchemy import or_

try:
    from .db.models import Gym, Trainer
    from .trainer_importance import _extract_base_name
except ImportError:
    from db.models import Gym, Trainer
    from trainer_importance import _extract_base_name


def _names_match(gym_trainer_name: str, trainer_name: str) -> bool:
    """
    Check if gym trainer name matches a Trainer's trainer_name.
    Handles "Brock" vs "Leader Brock", "Surge" vs "Lt. Surge", etc.
    """
    gym_base = _extract_base_name(gym_trainer_name or "")
    trainer_base = _extract_base_name(trainer_name or "")
    if not gym_base or not trainer_base:
        return False
    if gym_base == trainer_base:
        return True
    # Substring match (e.g. "Surge" in "Lt. Surge")
    if gym_base in trainer_base or trainer_base in gym_base:
        return True
    # Normalise punctuation (e.g. "tate&liza" vs "tate & liza")
    gym_norm = re.sub(r"[^a-z]", "", gym_base)
    trainer_norm = re.sub(r"[^a-z]", "", trainer_base)
    if gym_norm == trainer_norm:
        return True
    if SequenceMatcher(None, gym_base, trainer_base).ratio() >= 0.8:
        return True
    return False


def _gym_pokemon_names(pokemon: list) -> set[str]:
    """Extract pokemon names from gym's pokemon field (can be strings or dicts)."""
    names = set()
    for p in pokemon or []:
        if isinstance(p, str):
            names.add(p.strip().lower())
        elif isinstance(p, dict) and p.get("name"):
            names.add(str(p["name"]).strip().lower())
    return names


def _trainer_pokemon_names(pokemon: list) -> set[str]:
    """Extract pokemon names from trainer's pokemon JSON."""
    names = set()
    for p in pokemon or []:
        if isinstance(p, dict) and p.get("name"):
            names.add(str(p["name"]).strip().lower())
    return names


def _strip_form_suffix(name: str) -> str:
    """Strip regional/form suffixes for fuzzy matching (e.g. 'Raticate-Alola' -> 'raticate')."""
    return name.split("-")[0].strip().lower()


def _pokemon_match_score(gym_names: set[str], trainer_names: set[str]) -> int:
    """Count how many gym pokemon names appear in trainer's team (form-aware)."""
    if not gym_names:
        return 0
    trainer_bases = {_strip_form_suffix(n) for n in trainer_names}
    return sum(1 for n in gym_names if n in trainer_names or _strip_form_suffix(n) in trainer_bases)


def _subtype_bonus(trainer_name: str, gym_subtype: str | None) -> int:
    """Prefer Totem trainers for trials, Island Kahuna for kahunas."""
    tname = (trainer_name or "").lower()
    if gym_subtype == "trial" and tname.startswith("totem"):
        return 100
    if gym_subtype == "kahuna" and "kahuna" in tname:
        return 100
    return 0


def resolve_trainer_for_gym(
    db: Session,
    gym_trainer_name: str,
    game_name: str,
    gym_pokemon: list,
    shared_game_names: list[str],
    gym_subtype: str | None = None,
) -> int | None:
    """
    Find the best-matching Trainer for a gym by name and pokemon.

    Args:
        db: Database session
        gym_trainer_name: Gym's trainer_name (e.g. "Brock")
        game_name: Gym's game_name
        gym_pokemon: Gym's pokemon list (strings or dicts with "name")
        shared_game_names: Game names that share this trainer data (for Trainer.game_names)
        gym_subtype: 'trial', 'kahuna', or None — used to prefer Totem/Kahuna matches

    Returns:
        Trainer id if found, else None
    """
    if not gym_trainer_name or not shared_game_names:
        return None

    shared_lower = [g.lower() for g in shared_game_names]
    trainers = (
        db.query(Trainer)
        .filter(or_(*[Trainer.game_names.any(g) for g in shared_lower]))
        .all()
    )

    candidates = [
        t for t in trainers
        if _names_match(gym_trainer_name, t.trainer_name)
    ]

    if not candidates:
        return None
    if len(candidates) == 1:
        return candidates[0].id

    gym_names = _gym_pokemon_names(gym_pokemon)
    best = max(
        candidates,
        key=lambda t: (
            _subtype_bonus(t.trainer_name, gym_subtype),
            _pokemon_match_score(gym_names, _trainer_pokemon_names(t.pokemon or [])),
        ),
    )
    return best.id


def resolve_all_gym_trainers(db: Session) -> int:
    """
    Resolve trainer_id for all Gym rows that don't have one.
    Returns count of gyms updated.
    """
    try:
        from .api.routers.gyms import get_trainer_data_filename, get_game_names_for_trainer_data
    except ImportError:
        from api.routers.gyms import get_trainer_data_filename, get_game_names_for_trainer_data

    gyms = db.query(Gym).filter(Gym.trainer_id.is_(None)).all()
    updated = 0
    for gym in gyms:
        filename = get_trainer_data_filename(gym.game_name)
        shared = get_game_names_for_trainer_data(filename)
        trainer_id = resolve_trainer_for_gym(
            db,
            gym.trainer_name,
            gym.game_name,
            gym.pokemon or [],
            shared,
            gym_subtype=gym.gym_subtype,
        )
        if trainer_id is not None:
            gym.trainer_id = trainer_id
            updated += 1
    if updated:
        db.commit()
    return updated
