"""
Pokemon management router.
Handles pokemon CRUD operations, evolution, and status management.
"""
import copy
from datetime import datetime
from types import SimpleNamespace
from fastapi import APIRouter, HTTPException, Depends, status, Query, Header, Response
from sqlalchemy.orm import Session
from ..utils import verify_game_file
from ...db import models
from ...db.reference_cache import reference_data
from ..dependencies import get_db, get_current_user
from ..idempotency import lookup_processed, record_processed, should_short_circuit
from ..schemas import PokemonResponse, PokemonCreate, PokemonUpdate, TeamSynergySummary, IVCalculateRequest, IVCalculateResponse, IVRangeValue, IVSaveRequest, EVCalculateRequest, EVCalculateResponse, EVSaveRequest, PokemonStatsResponse
from ...calc import calculate_all_iv_ranges, calculate_evs_from_stats, calculate_stat_exp_from_stats, calculate_stat_spread, stats_out_of_reach
from ...team_synergy import summarize_team_coverage
from ...romhack_meta import starters as romhack_starters
from ...romhack_battle import types_for
from ...romhack_species import (
    overlay_base_stats,
    overlay_row,
    patched_pokemon,
    resolve_abilities,
    resolve_evolutions,
    resolve_types as resolve_hack_types,
    species_generation_for,
    variant_for,
)
from ..pokemon_lookup import find_pokemon_by_form, search_pokemon_by_forms, _extract_form_suffix, build_evolution_families, evolution_family_map

router = APIRouter()

_STAT_NAMES = {
    "hp": "HP", "attack": "Attack", "defense": "Defense", "special": "Special",
    "special_attack": "Sp. Atk", "special_defense": "Sp. Def", "speed": "Speed",
}


def _stored_gender(sent):
    """"m", "f" or None. Screens send "m", "male" or "Male"."""
    return {"m": "m", "male": "m", "f": "f", "female": "f"}.get((sent or "").strip().lower())


### Pokemon Management API




@router.get("/game-files/{game_file_id}/pokemon", response_model=list[PokemonResponse])
def get_all_pokemon(
    game_file_id: int,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all pokemon for a specific game file."""
    game_file = verify_game_file(game_file_id, user, db)

    return _owned_list_response(game_file, db)
    

    
@router.get("/game-files/{game_file_id}/pokemon/party")
def get_party_pokemon(game_file_id: int,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)):
    game_file = verify_game_file(game_file_id, user, db)

    return _owned_list_response(game_file, db, models.Status.PARTY)


@router.get("/game-files/{game_file_id}/team-synergy", response_model=TeamSynergySummary)
def get_team_synergy(
    game_file_id: int,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    game_file = verify_game_file(game_file_id, user, db)

    ref = reference_data(db)
    version = ref.version_by_name(game_file.game_name)

    if version is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Version for game file not found."
        )

    party_pokemon = db.query(models.OwnedPokemon).filter(
        models.OwnedPokemon.game_file_id == game_file.id,
        models.OwnedPokemon.status == models.Status.PARTY
    ).all()

    team = [
        {
            "name": pokemon.nickname or pokemon.name,
            "types": pokemon.types,
        }
        for pokemon in party_pokemon
    ]
    types_data = ref.types()

    if not types_data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Type data not available."
        )

    return summarize_team_coverage(
        team,
        species_generation_for(game_file.game_name, version.generation_id),
        types_for(game_file.game_name, types_data),
    )

@router.get("/game-files/{game_file_id}/pokemon/storage")
def get_stored_pokemon(game_file_id: int,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)):

    game_file = verify_game_file(game_file_id, user, db)
    return _owned_list_response(game_file, db, models.Status.STORED)
 
@router.get("/game-files/{game_file_id}/pokemon/fainted")
def get_fainted_pokemon(game_file_id: int,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)):

    game_file = verify_game_file(game_file_id, user, db)
    return _owned_list_response(game_file, db, models.Status.FAINTED)
 

@router.post("/game-files/{game_file_id}/pokemon")
def create_pokemon(game_file_id: int, pokemon: PokemonCreate,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key")):

    verify_game_file(game_file_id, user, db)

    existing_id = lookup_processed(db, idempotency_key)
    if should_short_circuit(idempotency_key, existing_id):
        existing = db.query(models.OwnedPokemon).filter_by(id=existing_id).first()
        if existing is None:
            return Response(status_code=204)
        return PokemonResponse.model_validate(existing)

    new_pokemon = add_pokemon(game_file_id, pokemon, db)
    record_processed(db, idempotency_key, "owned_pokemon", new_pokemon.id)
    db.commit()
    return new_pokemon


@router.delete("/game-files/{game_file_id}/pokemon/{pokemon_id}")
def delete_pokemon(
    game_file_id: int,
    pokemon_id: int,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a pokemon entirely from the game file."""
    verify_game_file(game_file_id, user, db)
    
    pokemon = db.query(models.OwnedPokemon).filter(
        models.OwnedPokemon.id == pokemon_id,
        models.OwnedPokemon.game_file_id == game_file_id
    ).first()
    
    if pokemon is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pokemon not found in team!"
        )
    
    db.delete(pokemon)
    db.commit()
    
    return {"message": "Successfully deleted!"}


def add_pokemon(game_file_id: int, pokemon: PokemonCreate, db: Session):
    pokemon_data = reference_data(db).pokemon_by_id(pokemon.poke_id)

    if pokemon_data is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Pokemon not found in database!")

    # Resolve generation-correct types
    resolved_types = _resolve_types_for_generation(pokemon_data, game_file_id, db)

    pokemon.gender = _stored_gender(pokemon.gender)

    party_pokemon = db.query(models.OwnedPokemon).filter(models.OwnedPokemon.game_file_id == game_file_id, models.OwnedPokemon.status == models.Status.PARTY).all()

    if (len(party_pokemon) >= 6) and pokemon.status == models.Status.PARTY:
         pokemon.status = models.Status.STORED

    pokemon_to_db = models.OwnedPokemon(
        game_file_id = game_file_id,
        poke_id = pokemon_data.poke_id,
        name = pokemon_data.name,
        nickname = pokemon.nickname,
        nature = pokemon.nature,
        ability = pokemon.ability or None,
        types = resolved_types,
        level = pokemon.level,
        gender = pokemon.gender,
        status = pokemon.status,
        caught_on = pokemon.caught_on,
        evolution_data = resolve_evolutions(pokemon_data, *_hack_run(game_file_id, db))
        )

    db.add(pokemon_to_db)
    db.flush()
    db.refresh(pokemon_to_db)

    return PokemonResponse.model_validate(pokemon_to_db)


    


def perform_swap(partied_pokemon: models.OwnedPokemon, swap_pokemon: models.OwnedPokemon, db: Session):
    """Helper function to swap two pokemon between party and storage."""
    if partied_pokemon.status is not models.Status.PARTY:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Pokemon to swap is not in party")
    
    partied_pokemon.status = models.Status.STORED  # type: ignore
    swap_pokemon.status = models.Status.PARTY  # type: ignore
    
    db.commit()
    db.refresh(partied_pokemon)
    db.refresh(swap_pokemon)
    
    return {"message": "Successfully swapped!", "partied_pokemon": PokemonResponse.model_validate(partied_pokemon), "swap_pokemon": PokemonResponse.model_validate(swap_pokemon)}

    
# edit level, nickname &/or status
@router.put("/game-files/{game_file_id}/pokemon/{id}/update")
def update_pokemon(id: int, game_file_id: int, 
                         pokemon_update: PokemonUpdate,
                         user: models.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    
    verify_game_file(game_file_id, user, db)
    
    
    pokemon = db.query(models.OwnedPokemon).filter(models.OwnedPokemon.id == id,
                                                   models.OwnedPokemon.game_file_id == game_file_id).first()
    
    if pokemon is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail ="id not found in database, or associated with user!")
    
    fields_set = pokemon_update.model_fields_set

    if 'level' in fields_set and pokemon_update.level is not None:
        pokemon.level = int(pokemon_update.level)  # type: ignore

    if 'nickname' in fields_set:
        pokemon.nickname = str(pokemon_update.nickname) if pokemon_update.nickname else None  # type: ignore

    if 'nature' in fields_set:
        pokemon.nature = pokemon_update.nature  # type: ignore

    if 'ability' in fields_set:
        pokemon.ability = str(pokemon_update.ability) if pokemon_update.ability else None  # type: ignore

    if 'gender' in fields_set:
        pokemon.gender = _stored_gender(pokemon_update.gender)  # type: ignore

    if 'moves' in fields_set:
        pokemon.moves = pokemon_update.moves  # type: ignore

    if 'held_item' in fields_set:
        pokemon.held_item = pokemon_update.held_item if pokemon_update.held_item else None  # type: ignore

    if 'status' in fields_set and pokemon_update.status is not None:
        # Check if trying to set status to PARTY and party is already full
        if pokemon_update.status == models.Status.PARTY:
            party_pokemon = db.query(models.OwnedPokemon).filter(
                models.OwnedPokemon.game_file_id == game_file_id,
                models.OwnedPokemon.status == models.Status.PARTY
            ).all()
            
            # If current pokemon is already in party, exclude it from count
            party_count = len(party_pokemon)
            if pokemon.status is models.Status.PARTY:
                # Current pokemon is already counted in party_pokemon, so subtract 1
                party_count -= 1
            
            if party_count >= 6:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Party is full (6 pokemon). Use the swap endpoint to replace a party member: POST /api/pokemon/game-files/{game_file_id}/pokemon_party/{{pokemon_party_id}}/pokemon/{id}/swap"
                )
        
        pokemon.status = pokemon_update.status  # type: ignore


    db.commit()
    db.refresh(pokemon)
    
    return PokemonResponse.model_validate(pokemon)
    
    



@router.post("/game-files/{game_file_id}/pokemon/{id}/evolve/{evolved_pokemon_name}")
def evolve_pokemon(id: int, evolved_pokemon_name: str, game_file_id: int, 
                         user: models.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
        
        verify_game_file(game_file_id, user, db)

        pokemon = db.query(models.OwnedPokemon).filter(models.OwnedPokemon.id == id,
                                                   models.OwnedPokemon.game_file_id == game_file_id).first()
        
        if pokemon is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail ="id not found in database, or associated with user!")
        
        form_hint = _extract_form_suffix(pokemon)
        evolved_pokemon = find_pokemon_by_form(db, evolved_pokemon_name, form_hint=form_hint)

        if evolved_pokemon is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail ="Evolved pokemon not found in database! Please input correct name")

    
        evolution_data = pokemon.evolution_data

        if evolution_data is None:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="pokemon does not have an evolution!")
        
        for evolution in evolution_data:
            if evolution["evolves_to"]["species"] == evolved_pokemon_name.lower(): # type: ignore
                evolution_details = evolution["evolves_to"]["evolution_details"]
                for evo_detail in evolution_details:
                    if evo_detail["min_level"] is not None and str(evo_detail["trigger"]["name"]) == "level-up": # type: ignore
                        if pokemon.level >= evo_detail["min_level"]: # type: ignore
                            return evolve(pokemon, evolved_pokemon, db)
                        # throw error
                        else:
                            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Pokemon hasn't reached the level requirement yet!")


                    # evolve
                    if evo_detail["min_level"] is None:
                        return evolve(pokemon, evolved_pokemon, db)
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evolution not found!")

def _mechanics_generation(game_file, db: Session) -> int:
    version = reference_data(db).version_by_name(game_file.game_name)
    fallback = int(version.generation_id) if version else 3
    return species_generation_for(game_file.game_name, fallback)


def _patched_base(pokemon_data: models.AllPokemon, game_file) -> models.AllPokemon:
    row = overlay_row(
        game_file.game_name, variant_for(game_file), pokemon_data.name, pokemon_data.poke_id
    )
    return patched_pokemon(pokemon_data, row) if row else pokemon_data


def _resolve_types_for_generation(pokemon_data: models.AllPokemon, game_file_id: int, db: Session) -> list:
    """Resolve generation-correct types for a Pokemon based on the game file's generation."""
    resolved_types = pokemon_data.types
    game_file = db.query(models.GameFiles).filter(models.GameFiles.id == game_file_id).first()
    if game_file:
        generation = _mechanics_generation(game_file, db)
        resolved_types = resolve_hack_types(
            pokemon_data, game_file.game_name, variant_for(game_file), generation
        )
    # Copy: the result may be the cached row's own list, and it gets stored on a row.
    return list(resolved_types) if resolved_types is not None else resolved_types


def _owned_list_response(
    game_file, db: Session, status: models.Status | None = None
) -> list[PokemonResponse]:
    """A game file's owned pokemon, optionally one status, with overlay types applied.

    The base AllPokemon rows and the generation come from the in-memory
    reference cache, so the only query is for the owned rows themselves.
    """
    query = db.query(models.OwnedPokemon).filter(
        models.OwnedPokemon.game_file_id == game_file.id
    )
    if status is not None:
        query = query.filter(models.OwnedPokemon.status == status)
    owned_pokemon = query.all()
    if not owned_pokemon:
        return []

    ref = reference_data(db)
    generation = _mechanics_generation(game_file, db)
    variant = variant_for(game_file)
    return [
        _owned_with_overlay_types(owned, game_file, variant, generation, ref.pokemon_by_id(owned.poke_id))
        for owned in owned_pokemon
    ]


def _hack_run(game_file_id: int, db: Session) -> tuple[str | None, str | None]:
    """The run's game and hack variant, which decide a species' abilities and evolutions."""
    game_file = db.query(models.GameFiles).filter(models.GameFiles.id == game_file_id).first()
    return (game_file.game_name, variant_for(game_file)) if game_file else (None, None)


def _owned_with_overlay_types(
    owned: models.OwnedPokemon, game_file, variant, generation: int, base
) -> PokemonResponse:
    """Return owned pokemon with Complete overlay types even if the stored row is stale."""
    resp = PokemonResponse.model_validate(owned)
    if not base:
        return resp
    types = resolve_hack_types(base, game_file.game_name, variant, generation)
    return resp.model_copy(update={
        "types": types,
        "base_stats": overlay_base_stats(base, game_file.game_name, variant),
    })


def _species_context(db: Session, game: str | None, variant: str | None, game_file_id: int | None):
    """Whose species data a lookup wants, or None for the official data.

    `game` (with `variant`) is answered from memory. `game_file_id` costs a query to find the
    run's game; it stays for app versions that still send it.
    """
    if game:
        if reference_data(db).version_by_name(game) is None:
            return None
        return SimpleNamespace(game_name=game, romhack_variant=variant)
    if game_file_id:
        return db.query(models.GameFiles).filter(models.GameFiles.id == game_file_id).first()
    return None


def _info_payload(pokemon: models.AllPokemon, game_file=None, db: Session | None = None) -> dict:
    types = list(pokemon.types or [])
    past_types = pokemon.past_types
    evolution_data = pokemon.evolution_data
    abilities = list(pokemon.abilities or [])
    stats = {
        "base_hp": pokemon.base_hp,
        "base_attack": pokemon.base_attack,
        "base_defense": pokemon.base_defense,
        "base_special_attack": pokemon.base_special_attack,
        "base_special_defense": pokemon.base_special_defense,
        "base_speed": pokemon.base_speed,
    }
    if game_file is not None and db is not None:
        gen = _mechanics_generation(game_file, db)
        types = resolve_hack_types(pokemon, game_file.game_name, variant_for(game_file), gen)
        # Already resolved for this run; the app would apply them again over the hack's types.
        past_types = None
        abilities = resolve_abilities(pokemon, game_file.game_name, variant_for(game_file))
        evolution_data = resolve_evolutions(pokemon, game_file.game_name, variant_for(game_file))
        overlay_stats = overlay_base_stats(pokemon, game_file.game_name, variant_for(game_file))
        if overlay_stats:
            stats = {
                "base_hp": overlay_stats["hp"],
                "base_attack": overlay_stats["attack"],
                "base_defense": overlay_stats["defense"],
                "base_special_attack": overlay_stats["special_attack"],
                "base_special_defense": overlay_stats["special_defense"],
                "base_speed": overlay_stats["speed"],
            }
    return {
        "id": pokemon.poke_id,
        "poke_id": pokemon.poke_id,
        "name": pokemon.name,
        "types": types,
        "past_types": past_types,
        "abilities": abilities,
        "weight": pokemon.weight,
        **stats,
        "evolution_data": evolution_data,
        "created_at": pokemon.created_at.isoformat() if pokemon.created_at is not None else datetime.now().isoformat(),
    }

def evolve(current_pokemon: models.OwnedPokemon, evolved_pokemon: models.AllPokemon, db: Session):
    """
    Evolve a Pokemon, handling ability changes:
    - If current ability exists in evolved Pokemon's abilities, keep it
    - Otherwise, clear ability (set to None) for user to select
    """
    current_pokemon.name = evolved_pokemon.name
    current_pokemon.poke_id = evolved_pokemon.poke_id
    current_pokemon.types = _resolve_types_for_generation(evolved_pokemon, current_pokemon.game_file_id, db)
    run = _hack_run(current_pokemon.game_file_id, db)
    abilities = resolve_abilities(evolved_pokemon, *run)
    current_pokemon.evolution_data = resolve_evolutions(evolved_pokemon, *run)
    
    # Handle ability: keep if it exists in evolved form's abilities, otherwise clear it
    if current_pokemon.ability and abilities: # type: ignore
        if current_pokemon.ability not in abilities:
            current_pokemon.ability = None  # type: ignore
    elif not abilities:
        # If evolved form has no abilities, clear it
        current_pokemon.ability = None  # type: ignore

    db.commit()
    db.refresh(current_pokemon)

    return PokemonResponse.model_validate(current_pokemon)

    
    



        

    
@router.post("/game-files/{game_file_id}/pokemon_party/{pokemon_party_id}/pokemon/{pokemon_switch_id}/swap", status_code=status.HTTP_200_OK)
def swap_pokemon(pokemon_party_id: int, pokemon_switch_id: int, game_file_id: int, 
                         user: models.User = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    
    verify_game_file(game_file_id, user, db)
 
   
    partied_pokemon = db.query(models.OwnedPokemon).filter(models.OwnedPokemon.id == pokemon_party_id,
                                                   models.OwnedPokemon.game_file_id == game_file_id).first()
        
    if partied_pokemon is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail ="id not found in database, or associated with user!")
    
    swap_pokemon = db.query(models.OwnedPokemon).filter(models.OwnedPokemon.id == pokemon_switch_id,
                                                   models.OwnedPokemon.game_file_id == game_file_id).first()
        
    if swap_pokemon is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail ="id not found in database, or associated with user!")

    return perform_swap(partied_pokemon, swap_pokemon, db)


@router.get("/search")
def search_pokemon(
    query: str,
    limit: int = 10,
    game_file_id: int | None = Query(None),
    game: str | None = Query(None),
    variant: str | None = Query(None),
    db: Session = Depends(get_db)
):
    """Search Pokemon by partial name match. Returns list of Pokemon matching the query."""
    if not query or len(query) < 1:
        return []
    
    # Validate limit
    if limit < 1 or limit > 50:
        limit = 10
    
    pokemon_list = search_pokemon_by_forms(db, query, limit)
    game_file = _species_context(db, game, variant, game_file_id)
    return [_info_payload(pokemon, game_file, db) for pokemon in pokemon_list]


@router.get("/name/{pokemon_name}")
def get_pokemon_info_by_name(
    pokemon_name: str,
    game_file_id: int | None = Query(None),
    game: str | None = Query(None),
    variant: str | None = Query(None),
    db: Session = Depends(get_db)
):
    """Get base pokemon information by name."""
    pokemon = find_pokemon_by_form(db, pokemon_name)
    
    if pokemon is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Pokemon with name '{pokemon_name}' not found in database!"
        )
    game_file = _species_context(db, game, variant, game_file_id)
    return _info_payload(pokemon, game_file, db)

@router.get("/game-files/{game_file_id}/owned-evolution-families")
def get_owned_evolution_families(
    game_file_id: int,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Every species name in the evolution families of this game file's owned Pokemon.

    Used by the route tracker to grey out un-catchable dupes (pre-evolutions and
    evolutions of already-owned Pokemon) on upcoming routes.
    """
    game_file = verify_game_file(game_file_id, user, db)

    owned_rows = db.query(models.OwnedPokemon.name).filter(
        models.OwnedPokemon.game_file_id == game_file.id
    ).all()
    owned_names = [row.name for row in owned_rows]
    if not owned_names:
        return {"names": [], "families": {}}

    all_pokemon = reference_data(db).all_pokemon()
    return {
        "names": build_evolution_families(all_pokemon, owned_names),
        "families": evolution_family_map(all_pokemon, owned_names),
    }


@router.get("/{poke_id}")
def get_pokemon_info(
    poke_id: int,
    game_file_id: int | None = Query(None),
    game: str | None = Query(None),
    variant: str | None = Query(None),
    db: Session = Depends(get_db)
):
    """Get base pokemon information by poke_id."""
    pokemon = reference_data(db).pokemon_by_id(poke_id)
    
    if pokemon is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Pokemon with poke_id {poke_id} not found in database!"
        )
    game_file = _species_context(db, game, variant, game_file_id)
    return _info_payload(pokemon, game_file, db)


# Remakes use starters from the original generation, not the generation
# the remake was released in.  Maps version_name -> starter generation_id.
_REMAKE_STARTER_GENERATION: dict[str, int] = {
    "firered": 1, "leafgreen": 1,
    "heartgold": 2, "soulsilver": 2,
    "omega-ruby": 3, "alpha-sapphire": 3,
    "brilliant-diamond": 4, "shining-pearl": 4,
    "lets-go-pikachu": 1, "lets-go-eevee": 1,
}

# Versions with non-standard starters.  Maps version_name -> list of pokemon names.
# Rom hacks list theirs in meta.json ("starters").
_VERSION_STARTER_OVERRIDE: dict[str, list[str]] = {
    "yellow": ["pikachu"],
    **romhack_starters(),
}


@router.get("/versions/{version_name}/starters")
def get_starters(
    version_name: str,
    db: Session = Depends(get_db)
):
    """Get starter pokemon list for a version. Handles Gen 5 special case."""
    ref = reference_data(db)
    version = ref.version_by_name(version_name)

    if version is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Version '{version_name}' not found in database!"
        )

    # Check for version-specific starter overrides (e.g. Yellow -> Pikachu)
    override = _VERSION_STARTER_OVERRIDE.get(version_name)
    if override is not None:
        starter_names = override
    else:
        # For remakes, look up starters from the original generation.
        starter_gen_id = _REMAKE_STARTER_GENERATION.get(version_name, version.generation_id)

        gen = ref.generation(starter_gen_id)

        if gen is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Generation for version '{version_name}' not found!"
            )

        pokedex = version.pokemon_pool or gen.pokemon

        # Gen 5 pokedex starts with victini, which breaks the pattern
        generation_id = getattr(gen, 'generation_id', None)
        if generation_id == 5:
            starter_names = pokedex[1:4]  # Skip index 0 (Victini), get next 3
        else:
            starter_names = pokedex[0:3]  # First 3 pokemon are starters
    
    # Look up full Pokemon data for each starter name
    starters = []
    for starter_name in starter_names:
        pokemon = find_pokemon_by_form(db, starter_name)
        if pokemon:
            starters.append(pokemon)
    
    return {"starters": starters}


@router.post("/game-files/{game_file_id}/pokemon/{pokemon_id}/calculate-ivs",
             response_model=IVCalculateResponse)
def calculate_ivs(
    game_file_id: int,
    pokemon_id: int,
    request: IVCalculateRequest,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Calculate possible IV/DV ranges from observed stats and EVs."""
    # Validate observed stats are positive integers
    for stat, val in request.observed_stats.items():
        if val <= 0:
            raise HTTPException(status_code=422, detail=f"Observed stat '{stat}' must be positive")

    game_file = verify_game_file(game_file_id, user, db)
    owned = db.query(models.OwnedPokemon).filter(
        models.OwnedPokemon.id == pokemon_id,
        models.OwnedPokemon.game_file_id == game_file_id,
    ).first()
    if not owned:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pokemon not found")

    base_pokemon = reference_data(db).pokemon_by_id(owned.poke_id)
    if not base_pokemon:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Base pokemon data not found")

    generation = _mechanics_generation(game_file, db)
    base_pokemon = _patched_base(base_pokemon, game_file)

    # Validate EVs based on generation
    for stat, val in request.evs.items():
        if generation <= 2:
            if not 0 <= val <= 65535:
                raise HTTPException(status_code=422, detail=f"Stat exp for '{stat}' must be 0-65535")
        else:
            if not 0 <= val <= 252:
                raise HTTPException(status_code=422, detail=f"EV for '{stat}' must be 0-252")
    if generation >= 3 and sum(request.evs.values()) > 510:
        raise HTTPException(status_code=422, detail="Total EVs cannot exceed 510")

    result = calculate_all_iv_ranges(
        base_pokemon, owned, request.observed_stats, request.evs, generation
    )

    return IVCalculateResponse(
        system=result["system"],
        values={k: IVRangeValue(min=v["min"], max=v["max"]) for k, v in result["values"].items()},
    )


@router.put("/game-files/{game_file_id}/pokemon/{pokemon_id}/ivs")
def save_ivs(
    game_file_id: int,
    pokemon_id: int,
    request: IVSaveRequest,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Save calculated IV/DV ranges to a pokemon."""
    game_file = verify_game_file(game_file_id, user, db)
    owned = db.query(models.OwnedPokemon).filter(
        models.OwnedPokemon.id == pokemon_id,
        models.OwnedPokemon.game_file_id == game_file_id,
    ).first()
    if not owned:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pokemon not found")

    generation = _mechanics_generation(game_file, db)
    system = "dv" if generation <= 2 else "iv"

    ivs_data = {
        "system": system,
        "values": {k: v.model_dump() for k, v in request.values.items()},
    }
    owned.ivs = ivs_data

    # Side-effect: persist EVs if provided (from IV calculator EV inputs)
    if request.evs:
        system = "stat_exp" if generation <= 2 else "ev"
        owned.evs = {
            "system": system,
            "values": request.evs,
        }

    db.commit()

    return {"message": "IVs saved successfully", "ivs": ivs_data}


@router.get("/game-files/{game_file_id}/pokemon/{pokemon_id}/stats",
            response_model=PokemonStatsResponse)
def get_pokemon_stats(
    game_file_id: int,
    pokemon_id: int,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return each stat's computed total range from saved IVs/DVs and EVs."""
    game_file = verify_game_file(game_file_id, user, db)
    owned = db.query(models.OwnedPokemon).filter(
        models.OwnedPokemon.id == pokemon_id,
        models.OwnedPokemon.game_file_id == game_file_id,
    ).first()
    if not owned:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pokemon not found")

    base_pokemon = reference_data(db).pokemon_by_id(owned.poke_id)
    if not base_pokemon:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Base pokemon data not found")

    generation = _mechanics_generation(game_file, db)
    base_pokemon = _patched_base(base_pokemon, game_file)

    result = calculate_stat_spread(base_pokemon, owned, owned.ivs, owned.evs, generation)
    return PokemonStatsResponse(**result)


@router.post("/game-files/{game_file_id}/pokemon/{pokemon_id}/calculate-evs",
             response_model=EVCalculateResponse)
def calculate_evs(
    game_file_id: int,
    pokemon_id: int,
    request: EVCalculateRequest,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Calculate EVs/stat exp from observed stats and known IVs/DVs."""
    for stat, val in request.observed_stats.items():
        if val <= 0:
            raise HTTPException(status_code=422, detail=f"Observed stat '{stat}' must be positive")

    game_file = verify_game_file(game_file_id, user, db)
    owned = db.query(models.OwnedPokemon).filter(
        models.OwnedPokemon.id == pokemon_id,
        models.OwnedPokemon.game_file_id == game_file_id,
    ).first()
    if not owned:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pokemon not found")

    base_pokemon = reference_data(db).pokemon_by_id(owned.poke_id)
    if not base_pokemon:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Base pokemon data not found")

    generation = _mechanics_generation(game_file, db)
    base_pokemon = _patched_base(base_pokemon, game_file)

    old = generation <= 2
    name, highest = ("DV", 15) if old else ("IV", 31)
    for stat, val in request.ivs.items():
        if not 0 <= val <= highest:
            raise HTTPException(status_code=422, detail=f"{_STAT_NAMES.get(stat, stat)} {name} must be 0-{highest}")

    work_out = calculate_stat_exp_from_stats if old else calculate_evs_from_stats
    result = work_out(base_pokemon, owned, request.ivs, request.observed_stats, generation)

    wrong = stats_out_of_reach(base_pokemon, owned, request.ivs, result, request.observed_stats, generation)
    if wrong:
        names = ", ".join(_STAT_NAMES.get(stat, stat) for stat in wrong)
        raise HTTPException(
            status_code=422,
            detail=f"No {'Stat Exp' if old else 'EVs'} can give these stats: {names}. "
                   f"Check them, the {name}s, the level{'' if old else ' and the nature'}.",
        )
    if not old and sum(result.values()) > 510:
        raise HTTPException(status_code=422, detail="These stats need more than 510 EVs in total. Check the numbers.")
    return EVCalculateResponse(system="stat_exp" if old else "ev", values=result)


@router.put("/game-files/{game_file_id}/pokemon/{pokemon_id}/evs")
def save_evs(
    game_file_id: int,
    pokemon_id: int,
    request: EVSaveRequest,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Save EV/stat exp values to a pokemon."""
    game_file = verify_game_file(game_file_id, user, db)
    owned = db.query(models.OwnedPokemon).filter(
        models.OwnedPokemon.id == pokemon_id,
        models.OwnedPokemon.game_file_id == game_file_id,
    ).first()
    if not owned:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pokemon not found")

    generation = _mechanics_generation(game_file, db)

    for stat, val in request.values.items():
        if generation <= 2:
            if not 0 <= val <= 65535:
                raise HTTPException(status_code=422, detail=f"Stat exp for '{stat}' must be 0-65535")
        else:
            if not 0 <= val <= 252:
                raise HTTPException(status_code=422, detail=f"EV for '{stat}' must be 0-252")
    if generation >= 3 and sum(request.values.values()) > 510:
        raise HTTPException(status_code=422, detail="Total EVs cannot exceed 510")

    evs_data = {
        "system": request.system,
        "values": request.values,
    }
    owned.evs = evs_data
    db.commit()
    return {"message": "EVs saved successfully", "evs": evs_data}
