"""A stable identity for each Pokémon in a save, so re-imports can match it.

The key survives evolution, nicknaming, leveling and moving between the
party and boxes:

* Gen 6: ``ec:{encryption constant}:{OT ID}:{OT SID}``
* Gen 3-5: ``pid:{PID}:{OT ID}:{OT SID}``
* Gen 1/2: ``lc:dv:{DVs}:{OT ID}:{base species}``. These games have no
  unique ID, so the key falls back to DVs, OT ID and evolution family. Two
  gift or static Pokémon can share it, so ``lc:`` (low confidence) matches
  are always shown to the user instead of applied.
* Unhatched eggs get the same key as the Pokémon they hatch into (the
  PID/EC is set when the egg is made), so a re-import matches the egg's row
  instead of adding it again. Eggs never get a route: route suggestions
  only apply to wild catches.
"""
from __future__ import annotations

from pokesave.data.families import base_species
from pokesave.models import Pokemon

LOW_CONFIDENCE = "lc:"


def save_key(generation: int, p: Pokemon) -> str | None:
    """The identity key for ``p``, or None when there's nothing stable to key on."""
    sid = p.ot_sid if p.ot_sid is not None else 0
    if generation >= 6 and p.encryption_constant is not None:
        return f"ec:{p.encryption_constant:08x}:{p.ot_id}:{sid}"
    if generation >= 3:
        if p.pid is None:
            return None
        return f"pid:{p.pid:08x}:{p.ot_id}:{sid}"
    dv = p.ivs
    # Gen 1/2 DVs are four 4-bit values; Special is stored once (sp_attack).
    packed = (dv.attack << 12) | (dv.defense << 8) | (dv.speed << 4) | dv.sp_attack
    return f"{LOW_CONFIDENCE}dv:{packed:04x}:{p.ot_id}:{base_species(p.species_id)}"


def is_low_confidence(key: str | None) -> bool:
    return key is not None and key.startswith(LOW_CONFIDENCE)
