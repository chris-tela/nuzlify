"""
Trainer data router.
Serves precomputed trainer data from the Trainer table.
"""
import re
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from pydantic import TypeAdapter
from sqlalchemy.orm import Session
from sqlalchemy import asc, or_

from ...db import models
from ...db.reference_cache import reference_data
from ...romhack_battle import types_for
from ...team_synergy import score_team_matchup
from ..dependencies import get_current_user, get_db
from ..daily_game_cap import guard_game_data
from ..rate_limits import data_read_limit
from ..schemas import (
    TrainerMatchupResponse,
    TrainerMoveDetailRequest,
    TrainerMoveDetailResponse,
    TrainerResponse,
)
from ..utils import verify_game_file

router = APIRouter()

# Version.version_name / game files use PokeAPI kebab-case; Trainer.game_names historically
# used spaced names for some titles (e.g. ORAS). Accept both when filtering.
_TRAINER_GAME_SLUG_ALIASES: dict[str, tuple[str, ...]] = {
    "omega-ruby": ("omega-ruby", "omega ruby"),
    "alpha-sapphire": ("alpha-sapphire", "alpha sapphire"),
    "ultra-sun": ("ultra-sun", "ultra sun"),
    "ultra-moon": ("ultra-moon", "ultra moon"),
    "x-y": ("x", "y"),
    "xy": ("x", "y"),
}


def _trainer_game_name_matchers(game_name: str) -> list[str]:
    g = (game_name or "").lower().strip()
    return list(dict.fromkeys(_TRAINER_GAME_SLUG_ALIASES.get(g, (g,))))


def _sanitize_trainers(trainers: list) -> list:
    """Drop null move slots so one bad roster row cannot 500 the whole tab."""
    for trainer in trainers:
        cleaned = []
        for pokemon in trainer.pokemon or []:
            if not isinstance(pokemon, dict):
                cleaned.append(pokemon)
                continue
            moves = pokemon.get("moves")
            types = pokemon.get("types")
            needs_copy = False
            if isinstance(moves, list) and any(not isinstance(move, str) for move in moves):
                moves = [move for move in moves if isinstance(move, str) and move.strip()]
                needs_copy = True
            if types is None:
                types = []
                needs_copy = True
            cleaned.append({**pokemon, "moves": moves, "types": types} if needs_copy else pokemon)
        trainer.pokemon = cleaned
    return trainers


def _normalize_move_name(move_name: str) -> str:
    raw = (move_name or "").strip().lower()
    raw = re.sub(r"\s*[x×]\s*\d+\s*$", "", raw)
    raw = re.sub(r"\s+", " ", raw).strip()
    return raw


def _move_name_candidates(move_name: str) -> list[str]:
    normalized = _normalize_move_name(move_name)
    if not normalized:
        return []

    ascii_safe = re.sub(r"[^a-z0-9\s\-']", "", normalized)
    hyphenated = ascii_safe.replace(" ", "-")
    compact = ascii_safe.replace(" ", "")
    return [normalized, ascii_safe, hyphenated, compact]


@router.post("/moves/details", response_model=list[TrainerMoveDetailResponse])
def get_trainer_move_details(
    payload: TrainerMoveDetailRequest,
    db: Session = Depends(get_db),
):
    """Get move table details for a batch of trainer move names."""
    requested_names = [name for name in payload.names if isinstance(name, str) and name.strip()]
    if len(requested_names) == 0:
        return []

    all_candidates: set[str] = set()
    candidates_by_requested: dict[str, list[str]] = {}
    for move_name in requested_names:
        candidates = _move_name_candidates(move_name)
        candidates_by_requested[move_name] = candidates
        all_candidates.update(candidates)

    ref = reference_data(db)
    move_rows = {}
    for candidate in all_candidates:
        row = ref.move_named(candidate)
        if row is not None:
            move_rows[candidate] = row

    results: list[TrainerMoveDetailResponse] = []
    for requested in requested_names:
        match = None
        for candidate in candidates_by_requested.get(requested, []):
            if candidate in move_rows:
                match = move_rows[candidate]
                break

        if match is None:
            results.append(
                TrainerMoveDetailResponse(
                    requested_name=requested,
                )
            )
            continue

        results.append(
            TrainerMoveDetailResponse(
                requested_name=requested,
                name=match.name,
                type_name=match.type_name,
                pp=match.pp,
                power=match.power,
                damage_class=match.damage_class,
                effect=match.effect,
            )
        )

    return results


def _hydrate_trainer_pokemon_types(trainers: list[models.Trainer], db: Session) -> list[models.Trainer]:
    """
    Ensure each trainer pokemon entry has a `types` array.
    Falls back to AllPokemon lookup by poke_id when missing in trainer JSON.
    """
    missing_type_ids: set[int] = set()
    for trainer in trainers:
        for pokemon in (trainer.pokemon or []):
            if not isinstance(pokemon, dict):
                continue
            poke_id = pokemon.get("poke_id")
            types = pokemon.get("types")
            if poke_id is not None and (not isinstance(types, list) or len(types) == 0):
                missing_type_ids.add(poke_id)

    type_map: dict[int, list[str]] = {}
    if missing_type_ids:
        ref = reference_data(db)
        for poke_id in missing_type_ids:
            row = ref.pokemon_by_id(poke_id)
            if row is not None:
                type_map[poke_id] = list(row.types or [])

    if not type_map:
        return trainers

    for trainer in trainers:
        pokemon_list = trainer.pokemon or []
        updated = False
        hydrated_list = []

        for pokemon in pokemon_list:
            if not isinstance(pokemon, dict):
                hydrated_list.append(pokemon)
                continue

            poke_id = pokemon.get("poke_id")
            types = pokemon.get("types")
            if poke_id in type_map and (not isinstance(types, list) or len(types) == 0):
                hydrated_list.append({**pokemon, "types": type_map[poke_id]})
                updated = True
            else:
                hydrated_list.append(pokemon)

        if updated:
            trainer.pokemon = hydrated_list

    return trainers


@router.get("/matchup/{trainer_id}", response_model=TrainerMatchupResponse)
def get_trainer_matchup_synergy(
    trainer_id: int,
    game_file_id: int = Query(..., alias="gameFileId"),
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get matchup synergy % between party team and one trainer's team."""
    game_file = verify_game_file(game_file_id, user, db)
    trainer = db.query(models.Trainer).filter(models.Trainer.id == trainer_id).first()

    if trainer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Trainer not found.",
        )

    ref = reference_data(db)
    version = ref.version_by_name(game_file.game_name)
    if version is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Version for game file not found.",
        )

    party_pokemon = db.query(models.OwnedPokemon).filter(
        models.OwnedPokemon.game_file_id == game_file.id,
        models.OwnedPokemon.status == models.Status.PARTY,
    ).all()
    if len(party_pokemon) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No PARTY pokemon available to evaluate.",
        )

    team1 = [pokemon.types for pokemon in party_pokemon if pokemon.types]
    trainer_team = trainer.pokemon or []
    trainer_poke_ids = [
        pokemon.get("poke_id")
        for pokemon in trainer_team
        if isinstance(pokemon, dict) and pokemon.get("poke_id") is not None
    ]

    trainer_by_id = {}
    for poke_id in trainer_poke_ids:
        row = ref.pokemon_by_id(poke_id)
        if row is not None:
            trainer_by_id[poke_id] = row.types

    team2 = []
    for pokemon in trainer_team:
        if not isinstance(pokemon, dict):
            continue

        types = pokemon.get("types")
        if not types and pokemon.get("poke_id") in trainer_by_id:
            types = trainer_by_id[pokemon.get("poke_id")]
        if not types:
            continue
        team2.append(types)

    if len(team2) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Trainer team has no type data available.",
        )

    types_data = ref.types()
    if not types_data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Type data not available.",
        )

    result = score_team_matchup(
        team1, team2, version.generation_id, types_for(game_file.game_name, types_data)
    )
    return {"score_percent": result["score_percent"]}


_TRAINER_LIST = TypeAdapter(list[TrainerResponse])


def _trainer_list_json(game_name: str, difficulty: str | None, important_only: bool, db: Session) -> Response:
    """A game's roster as JSON, built once and then served from memory.

    The roster only changes when a data script rewrites the trainer table,
    which the reference cache notices, so the serialized payload is reused
    until then instead of re-reading every trainer row per request.
    """
    matchers = _trainer_game_name_matchers(game_name)

    def build() -> bytes:
        query = db.query(models.Trainer).filter(
            or_(*[models.Trainer.game_names.any(m) for m in matchers])
        )
        if important_only:
            query = query.filter(models.Trainer.is_important == True)  # noqa: E712
        if difficulty:
            query = query.filter(
                or_(models.Trainer.difficulty == difficulty, models.Trainer.difficulty.is_(None))
            )
        trainers = query.order_by(asc(models.Trainer.battle_order), asc(models.Trainer.id)).all()
        trainers = _hydrate_trainer_pokemon_types(_sanitize_trainers(trainers), db)
        payload = _TRAINER_LIST.dump_json(_TRAINER_LIST.validate_python(trainers, from_attributes=True))
        # The rows were only edited in memory for the response; never write them back.
        for trainer in trainers:
            db.expunge(trainer)
        return payload

    ref = reference_data(db)
    slug = (game_name or "").lower().strip()
    # Only memoize real games and difficulties: the path and query string are
    # unauthenticated, so caching arbitrary values would let anyone grow memory.
    memoable = (
        (slug in _TRAINER_GAME_SLUG_ALIASES or ref.version_by_name(slug) is not None)
        and (not difficulty or difficulty in ref.trainer_difficulties())
    )
    if not memoable:
        return Response(content=build(), media_type="application/json")
    body = ref.memo_bytes(("trainers", tuple(matchers), difficulty or None, important_only), build)
    return Response(content=body, media_type="application/json")


@router.get("/{game_name}/important", response_model=list[TrainerResponse])
@data_read_limit
def get_important_trainers(
    request: Request,
    game_name: str,
    difficulty: str | None = None,
    db: Session = Depends(get_db),
):
    """Get only important trainers for a game."""
    guard_game_data(request, game_name)
    return _trainer_list_json(game_name, difficulty, True, db)


@router.get("/{game_name}", response_model=list[TrainerResponse])
@data_read_limit
def get_trainers_by_game(
    request: Request,
    game_name: str,
    difficulty: str | None = None,
    db: Session = Depends(get_db),
):
    """Get all trainers for a game, ordered by battle_order."""
    guard_game_data(request, game_name)
    return _trainer_list_json(game_name, difficulty, False, db)
