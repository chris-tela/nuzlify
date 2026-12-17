"""Route progress signals read from a save's event flags.

Trainer-defeated flags sit at ``base + trainer ID`` in the event-flag array.
The ID range past the game's last trainer holds unrelated flags, so callers
must intersect the result with a trainer table.
"""
from __future__ import annotations

from .models import SaveFile

# Trainer flag base per game. Diamond/Pearl is left out until its base is
# verified; Gen 5 has no public base. Crystal has no base: each
# trainer has its own named event flag, so its table (api.trainer_routes) is
# keyed by flag number and the base is 0. Gen 1 and Gold/Silver work the same
# way. Gen 6 flags sit at 0x6CC + trainer ID (FlagsEditorEX's TRID_NULL is
# 0x6CC; checked against nine real X/Y and ORAS saves, where 0x6CC finds more
# beaten trainers than 0x6CB or 0x6CD on every save).
TRAINER_FLAG_BASE: dict[str, int] = {
    "Red/Blue": 0,
    "Yellow": 0,
    "Crystal": 0,
    "Gold/Silver": 0,
    "Emerald": 0x500,
    "Ruby/Sapphire": 0x500,
    "FireRed/LeafGreen": 0x500,
    "Platinum": 0x550,
    "HeartGold/SoulSilver": 0x550,
    **{game: 0x6CC for game in ("Pokemon X", "Pokemon Y", "Pokemon X/Y", "Pokemon Omega Ruby",
                                "Pokemon Alpha Sapphire", "Pokemon Omega Ruby/Alpha Sapphire")},
}


def flag_set(save: SaveFile, n: int) -> bool:
    """Whether event flag ``n`` is set. False when the save has no flag data."""
    flags = save.event_flags
    if flags is None or n < 0 or (n >> 3) >= len(flags):
        return False
    return bool(flags[n >> 3] >> (n & 7) & 1)


def defeated_trainer_ids(save: SaveFile) -> set[int] | None:
    """Trainer IDs whose defeated flag is set, or None when the game has no
    known trainer flag base or the save has no flag data."""
    base = TRAINER_FLAG_BASE.get(save.game)
    if base is None or save.event_flags is None:
        return None
    total = len(save.event_flags) * 8
    return {n - base for n in range(base, total) if flag_set(save, n)}
