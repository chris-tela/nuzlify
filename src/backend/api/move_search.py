"""Shared move-name search for damage calc (intro generation ceiling)."""
import re
from sqlalchemy.orm import Session

from ..db.reference_cache import reference_data
from .schemas import MoveSearchResult


def normalize_move_search_text(s: str) -> str:
    """Lowercase; treat hyphens/underscores as spaces; collapse whitespace."""
    if not s:
        return ""
    raw = s.strip().lower()
    raw = re.sub(r"[-_]+", " ", raw)
    raw = re.sub(r"\s+", " ", raw).strip()
    return raw


def search_moves_in_db(
    db: Session,
    q: str,
    generation: int,
    limit: int,
) -> list[MoveSearchResult]:
    """Return move slugs where Move.generation <= generation (intro gen, PokeAPI)."""
    move_list = [(m.name, m.type_name) for m in reference_data(db).moves_up_to(generation)]
    nq = normalize_move_search_text(q)
    if not nq:
        return [MoveSearchResult(name=n, type_name=t) for n, t in move_list[:limit]]

    matches: list[tuple[int, str, str]] = []
    for name, type_name in move_list:
        nn = normalize_move_search_text(name)
        if nq not in nn:
            continue
        tier = 0 if nn.startswith(nq) else 1
        matches.append((tier, name, type_name))

    matches.sort(key=lambda t: (t[0], t[1]))
    return [MoveSearchResult(name=n, type_name=t) for _, n, t in matches[:limit]]
