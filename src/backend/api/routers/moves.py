"""
Move database endpoints. Mounted at /api/moves so paths never overlap
/api/trainers/{game_name} (e.g. GET .../trainers/sapphire).
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..dependencies import get_db
from ..schemas import MoveSearchResult
from ..move_search import search_moves_in_db

router = APIRouter()


@router.get("/search", response_model=list[MoveSearchResult])
def search_moves(
    q: str = Query("", max_length=80),
    generation: int = Query(
        5,
        ge=1,
        le=9,
        description="Main series generation (1–9). Includes moves introduced in that gen or earlier.",
    ),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """Search move names; Move.generation is intro generation (PokeAPI)."""
    return search_moves_in_db(db, q, generation, limit)
