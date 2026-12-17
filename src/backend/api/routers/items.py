"""Item lookup endpoints. Mounted at /api/items."""
import re

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..dependencies import get_db
from ...db.reference_cache import reference_data

router = APIRouter()


@router.post("/batch")
def get_items_batch(
    body: dict,
    db: Session = Depends(get_db),
):
    """Look up item descriptions and sprite filenames by name(s).
    Body: { "names": ["choice-band", "leftovers"] }
    Returns: [{ "name": "choice-band", "description": "...", "sprite": "choice-band.webp" }, ...]
    """
    names = body.get("names", [])
    if not names:
        return []

    # Normalize: lowercase, spaces→hyphens
    normalized = [n.strip().lower().replace(" ", "-") for n in names if n and n.strip()]
    if not normalized:
        return []

    ref = reference_data(db)
    lookup = {}
    for n in normalized:
        row = ref.item_named(n)
        if row is not None:
            lookup[n] = {"description": row.description, "sprite": row.sprite}
    return [
        {
            "name": n,
            "description": lookup.get(n, {}).get("description"),
            "sprite": lookup.get(n, {}).get("sprite"),
        }
        for n in normalized
    ]


def _normalize_search(s: str) -> str:
    raw = s.strip().lower()
    raw = re.sub(r"[-_]+", " ", raw)
    raw = re.sub(r"\s+", " ", raw).strip()
    return raw


@router.get("/search")
def search_items(
    q: str = Query("", min_length=0, max_length=100),
    limit: int = Query(20, ge=1, le=50),
    db: Session = Depends(get_db),
):
    """Search held items by name.

    Supports multi-word queries — all words must appear in the item name
    (in any order).  Ranking: exact match > prefix > all-words-present.
    """
    rows = reference_data(db).items()

    nq = _normalize_search(q)
    if not nq:
        return [
            {"name": r.name, "description": r.description, "sprite": r.sprite}
            for r in rows[:limit]
        ]

    query_words = nq.split()

    matches: list[tuple[int, str, str | None, str | None]] = []
    for r in rows:
        nn = _normalize_search(r.name)
        if not all(w in nn for w in query_words):
            continue
        if nn == nq:
            tier = 0
        elif nn.startswith(nq):
            tier = 1
        elif nq in nn:
            tier = 2
        else:
            tier = 3
        matches.append((tier, r.name, r.description, r.sprite))

    matches.sort(key=lambda t: (t[0], t[1]))
    return [
        {"name": m[1], "description": m[2], "sprite": m[3]}
        for m in matches[:limit]
    ]
