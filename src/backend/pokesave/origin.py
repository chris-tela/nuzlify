"""Where an owned Pokémon came from: wild catch, egg, trade, event or transfer.

Route mapping only applies to ``WILD`` Pokémon. Gifts and statics carry an
ordinary route location (the Gen 3 starter says "Route 101"), so they come
out as ``WILD`` here and are tagged by the route crosswalk's gift list.

Location and version constants are from PKHeX.Core 26.10.18
(Game/Locations/Locations.cs and Game/Enums/GameVersion.cs).
"""
from __future__ import annotations

from enum import Enum

from pokesave.models import Pokemon, Trainer


class OriginKind(str, Enum):
    WILD = "wild"
    EGG = "egg"  # hatched
    UNHATCHED_EGG = "unhatched_egg"
    NPC_TRADE = "npc_trade"  # in-game trade
    TRADED_IN = "traded_in"  # another player's Pokémon, or from another game
    EVENT = "event"
    TRANSFER = "transfer"  # Pal Park / Poké Transfer from an earlier generation
    UNKNOWN = "unknown"  # the save records no origin (Gen 1, Gold/Silver catches)


# PKHeX GameVersion values for the games each save can hold natively.
ORIGIN_GAMES_BY_GROUP: dict[str, frozenset[int]] = {
    "Ruby/Sapphire": frozenset({1, 2}),  # S, R
    "Emerald": frozenset({3}),
    "FireRed/LeafGreen": frozenset({4, 5}),
    "Diamond/Pearl": frozenset({10, 11}),
    "Platinum": frozenset({12}),
    "HeartGold/SoulSilver": frozenset({7, 8}),
    "Black/White": frozenset({20, 21}),
    "Black 2/White 2": frozenset({22, 23}),
    "X/Y": frozenset({24, 25}),
    "Omega Ruby/Alpha Sapphire": frozenset({26, 27}),
}

_GEN_OF_VERSION: dict[int, int] = {
    **{v: 3 for v in (1, 2, 3, 4, 5, 15)},  # R/S/E/FR/LG, Colosseum/XD
    **{v: 4 for v in (7, 8, 10, 11, 12)},
    **{v: 5 for v in (20, 21, 22, 23)},
    **{v: 6 for v in (24, 25, 26, 27)},
}

# Gen 2: LinkTrade2NPC = 126; 127 is the "(Event)" landmark.
_GEN2_NPC_TRADE = 126
_GEN2_EVENT = 127
# Gen 3: 253 "(Gift Egg)", LinkTrade3NPC = 254, 255 "(Fateful Encounter)".
_GEN3_GIFT_EGG = 253
_GEN3_NPC_TRADE = 254
_GEN3_EVENT = 255
# Gen 4: Transfer3 (Pal Park) = 55, LinkTrade4NPC = 2001, events 3000+.
_GEN4_PAL_PARK = 55
_GEN4_NPC_TRADE = 2001
# Gen 5: Transfer4 (Poké Transfer) = 30001, LinkTrade5NPC = 30002.
_GEN5_POKE_TRANSFER = 30001
_GEN5_NPC_TRADE = 30002
# Gen 6: LinkTrade6NPC = 30001.
_GEN6_NPC_TRADE = 30001
# Gen 5/6 event locations.
_EVENT_RANGE_5_6 = range(40000, 50000)


def _group_for(game: str) -> str | None:
    name = game.removeprefix("Pokemon ").strip()
    if name in ORIGIN_GAMES_BY_GROUP:
        return name
    for group in ORIGIN_GAMES_BY_GROUP:
        if name in group.split("/"):
            return group
    return None


def _is_other_trainer(generation: int, pkmn: Pokemon, trainer: Trainer) -> bool:
    if pkmn.ot_id != trainer.id:
        return True
    if generation >= 3 and pkmn.ot_sid is not None and trainer.secret_id is not None:
        return pkmn.ot_sid != trainer.secret_id
    return pkmn.ot_name != trainer.name


def classify_origin(generation: int, game: str, pkmn: Pokemon, trainer: Trainer) -> OriginKind:
    """Classify one owned Pokémon. Rules are checked in order."""
    if pkmn.is_egg:
        return OriginKind.UNHATCHED_EGG

    met = pkmn.met_location_id
    if generation == 1 or met is None:
        return OriginKind.UNKNOWN

    origin_gen = _GEN_OF_VERSION.get(pkmn.origin_game_id) if pkmn.origin_game_id is not None else None

    # Transfers from an earlier generation overwrite (Gen 4/5) or keep (Gen 6)
    # the met location, so they never count as a catch on this save's routes.
    if generation == 4 and met == _GEN4_PAL_PARK and origin_gen == 3:
        return OriginKind.TRANSFER
    if generation == 5 and met == _GEN5_POKE_TRANSFER:
        return OriginKind.TRANSFER
    if generation == 6 and origin_gen is not None and origin_gen < 6:
        return OriginKind.TRANSFER

    if (
        (generation == 2 and met == _GEN2_NPC_TRADE)
        or (generation == 3 and met == _GEN3_NPC_TRADE)
        or (generation == 4 and met == _GEN4_NPC_TRADE)
        or (generation == 5 and met == _GEN5_NPC_TRADE)
        or (generation == 6 and met == _GEN6_NPC_TRADE)
    ):
        return OriginKind.NPC_TRADE

    if (
        (generation == 2 and met == _GEN2_EVENT)
        or (generation == 3 and met == _GEN3_EVENT)
        or (generation == 4 and 3000 <= met < 4000)
        or (generation in (5, 6) and met in _EVENT_RANGE_5_6)
    ):
        return OriginKind.EVENT

    group = _group_for(game)
    if _is_other_trainer(generation, pkmn, trainer):
        return OriginKind.TRADED_IN
    if generation >= 3 and group is not None and pkmn.origin_game_id is not None:
        if pkmn.origin_game_id not in ORIGIN_GAMES_BY_GROUP[group]:
            return OriginKind.TRADED_IN

    hatched = (
        (generation == 2 and pkmn.met_level == 1)
        or (generation == 3 and (pkmn.met_level == 0 or met == _GEN3_GIFT_EGG))
        or (generation >= 4 and bool(pkmn.egg_location_id))
    )
    if hatched:
        return OriginKind.EGG
    return OriginKind.WILD
