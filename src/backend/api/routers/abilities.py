"""Ability lookup endpoints. Mounted at /api/abilities."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..dependencies import get_db
from ...db.reference_cache import reference_data

router = APIRouter()


@router.post("/batch")
def get_abilities_batch(
    body: dict,
    db: Session = Depends(get_db),
):
    """Look up ability descriptions by name(s).
    Body: { "names": ["flash-fire", "intimidate"] }
    Returns: [{ "name": "flash-fire", "description": "..." }, ...]
    """
    names = body.get("names", [])
    if not names:
        return []

    # Normalize: lowercase, spaces→hyphens
    normalized = [n.strip().lower().replace(" ", "-") for n in names if n and n.strip()]
    if not normalized:
        return []

    ref = reference_data(db)
    return [
        {"name": n, "description": ref.ability_description(n)}
        for n in normalized
    ]
