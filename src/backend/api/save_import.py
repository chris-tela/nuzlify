"""Save file parsing and data cleansing for import into nuzlocke-tracker."""

import logging
import sys
from pathlib import Path

# Ensure local backend packages (including `pokesave`) are importable
# regardless of whether API is launched as `api.main` or `src.backend.api.main`.
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from pokesave.detect import detect
from pokesave.models import SaveFile, Pokemon as PokesavePokemon
from pokesave.origin import classify_origin

from .save_identity import save_key
from .route_progress_inference import infer_routes
from .trainer_routes import TRAINER_ONLY_GROUP
from .save_routes import CROSSWALK_GROUP, RouteSummary, crosswalk_for, suggest_route
from .item_slugs import item_slug

logger = logging.getLogger(__name__)

# pokesave's game names -> the DB version names they can be.
SAVE_GAME_TO_VERSIONS: dict[str, list[str]] = {
    "Red/Blue": ["red", "blue"],
    "Yellow": ["yellow"],
    "Gold/Silver": ["gold", "silver"],
    "Crystal": ["crystal"],
    "Ruby/Sapphire": ["ruby", "sapphire"],
    "Emerald": ["emerald"],
    "FireRed/LeafGreen": ["firered", "leafgreen"],
    "Diamond/Pearl": ["diamond", "pearl"],
    "Platinum": ["platinum"],
    "HeartGold/SoulSilver": ["heartgold", "soulsilver"],
    "Black/White": ["black", "white"],
    "Black 2/White 2": ["black-2", "white-2"],
    # Gen 6
    "Pokemon X": ["x"],
    "Pokemon Y": ["y"],
    "Pokemon X/Y": ["x", "y"],
    "Pokemon Omega Ruby": ["omega-ruby"],
    "Pokemon Alpha Sapphire": ["alpha-sapphire"],
    "Pokemon Omega Ruby/Alpha Sapphire": ["omega-ruby", "alpha-sapphire"],
    # Gen 7
    "Pokemon Sun": ["sun"],
    "Pokemon Moon": ["moon"],
    "Pokemon Sun/Moon": ["sun", "moon"],
    "Pokemon Ultra Sun": ["ultra-sun"],
    "Pokemon Ultra Moon": ["ultra-moon"],
    "Pokemon Ultra Sun/Ultra Moon": ["ultra-sun", "ultra-moon"],
}

VALID_NATURES = {
    "Hardy", "Lonely", "Brave", "Adamant", "Naughty",
    "Bold", "Docile", "Relaxed", "Impish", "Lax",
    "Timid", "Hasty", "Serious", "Jolly", "Naive",
    "Modest", "Mild", "Quiet", "Bashful", "Rash",
    "Calm", "Gentle", "Sassy", "Careful", "Quirky",
}


def parse_save_file(data: bytes, route_progress: list[str] | None = None) -> dict:
    """Parse raw .sav bytes and return a cleansed preview dict.

    Returns dict with keys: generation, game, compatible_versions,
    trainer_name, badges, pokemon, route_summary, progress, box_names,
    inferred_routes.

    ``route_progress`` is the game file's current progress when updating;
    for a location that covers several routes, the suggestion picks the
    first one not already done.

    Raises:
        ValueError: If the file cannot be parsed.
    """
    generation, game = detect(data)
    parser = _get_parser(generation)
    save: SaveFile = parser.parse(data)

    compatible_versions = SAVE_GAME_TO_VERSIONS.get(game, [])
    if not compatible_versions:
        logger.warning(f"No version mapping for game '{game}', using lowercase")
        compatible_versions = [game.lower().replace(" ", "-")]

    owned = [*save.party]
    for box_pokemon in save.boxes.values():
        owned.extend(box_pokemon)
    # Day-Care and Battle Box Pokémon are owned too (status "Stored").
    owned.extend([*save.daycare, *save.battle_box])

    cw = crosswalk_for(game)
    summary = RouteSummary()
    all_pokemon = []
    for pkmn in owned:
        origin = classify_origin(generation, game, pkmn, save.trainer)
        suggestion = suggest_route(cw, origin, pkmn, route_progress)
        summary.add(origin, suggestion, pkmn.met_location_id)
        entry = _cleanse_pokemon(pkmn)
        entry.update({
            "caught_on": suggestion["chosen"] if suggestion else None,
            "save_key": save_key(generation, pkmn),
            "met_location_id": pkmn.met_location_id,
            "met_location_name": pkmn.met_location,
            "egg_location_id": pkmn.egg_location_id,
            "origin_kind": origin.value,
            "route_suggestion": suggestion,
            "save_storage": _storage(pkmn),
            "save_box": pkmn.box,
            "save_slot": pkmn.slot,
            "party_fainted": pkmn.location == "party" and pkmn.hp == 0,
            "ot_is_player": pkmn.ot_id == save.trainer.id and pkmn.ot_name == save.trainer.name,
        })
        all_pokemon.append(entry)
    if cw is not None:
        summary.split_untracked(cw.no_app_route)

    return {
        "generation": generation,
        "game": game,
        "compatible_versions": compatible_versions,
        "trainer_name": save.trainer.name,
        "badges": save.trainer.badges,
        "pokemon": all_pokemon,
        "route_summary": summary.as_dict(),
        "progress": {
            "badge_count": len(save.trainer.badges),
            "tid": save.trainer.id,
            "sid": save.trainer.secret_id,
        },
        "box_names": {str(k): v for k, v in save.box_names.items()},
        # Routes reached according to beaten trainers, for the user to confirm.
        # The router puts them in story order (it has the version's order).
        "inferred_routes": [
            r.as_dict() for r in infer_routes(save, CROSSWALK_GROUP.get(game) or TRAINER_ONLY_GROUP.get(game, ""), cw)
            if r.slug not in set(route_progress or [])
        ],
    }


def _storage(pkmn: PokesavePokemon) -> str:
    """Where the save keeps it: party, box, daycare or battle_box."""
    return {"party": "party", "Day-Care": "daycare", "Battle Box": "battle_box"}.get(pkmn.location, "box")


def _stat_dict(stats) -> dict | None:
    if not stats:
        return None
    return {
        "hp": stats.hp,
        "attack": stats.attack,
        "defense": stats.defense,
        "speed": stats.speed,
        "sp_attack": stats.sp_attack,
        "sp_defense": stats.sp_defense,
    }


def _cleanse_pokemon(pkmn: PokesavePokemon) -> dict:
    """Convert a pokesave Pokemon model to a cleansed dict for DB import."""
    nature = None
    if pkmn.nature and pkmn.nature in VALID_NATURES:
        nature = pkmn.nature

    ability = pkmn.ability.lower() if pkmn.ability else None
    status = "Party" if pkmn.location == "party" else "Stored"
    level = max(1, min(100, pkmn.level))

    # The species name in ALL CAPS is the game's default, not a real nickname.
    nickname = pkmn.nickname
    if nickname and nickname.upper() == nickname and nickname.upper() == pkmn.species.upper():
        nickname = None

    moves_data = None
    if pkmn.moves:
        moves_data = [m.name for m in pkmn.moves if m.name]

    return {
        "poke_id": pkmn.species_id,
        "name": pkmn.species.lower(),
        "nickname": nickname,
        "nature": nature,
        "ability": ability,
        "level": level,
        "status": status,
        "caught_on": pkmn.met_location,
        "ivs": _stat_dict(pkmn.ivs),
        "evs": _stat_dict(pkmn.evs),
        "moves": moves_data,
        "held_item": item_slug(pkmn.held_item),
    }


def _get_parser(generation: int):
    """Return the parser instance for a given generation (lazy imports)."""
    parsers = {}
    first_error = None
    for gen, mod_name, cls_name in [
        (1, "pokesave.parsers.gen1", "Gen1Parser"),
        (2, "pokesave.parsers.gen2", "Gen2Parser"),
        (3, "pokesave.parsers.gen3", "Gen3Parser"),
        (4, "pokesave.parsers.gen4", "Gen4Parser"),
        (5, "pokesave.parsers.gen5", "Gen5Parser"),
        (6, "pokesave.parsers.gen6", "Gen6Parser"),
        (7, "pokesave.parsers.gen7", "Gen7Parser"),
    ]:
        try:
            mod = __import__(mod_name, fromlist=[cls_name])
            parsers[gen] = getattr(mod, cls_name)
        except ImportError as e:
            if first_error is None:
                first_error = (mod_name, e)
            logger.debug("%s unavailable: %s", mod_name, e)

    parser_cls = parsers.get(generation)
    if parser_cls is None:
        loaded = list(parsers.keys())
        logger.warning(
            "No parser for gen %s. Loaded: %s. sys.path[:5]=%s",
            generation, loaded or "none", sys.path[:5],
        )
        if first_error:
            mod_name, err = first_error
            logger.warning("First parser import failed: %s -> %s", mod_name, err)
        raise ValueError(f"No parser available for Generation {generation}")
    return parser_cls()
