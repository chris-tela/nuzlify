"""
Route/encounter management router.
Handles route progression and encounter data.
"""
from fastapi import APIRouter, HTTPException, Depends, status, Header, Request, Response
from sqlalchemy.orm import Session
from ..utils import verify_game_file
from ...db import models
from ...db.reference_cache import reference_data
from ..dependencies import get_db, get_current_user
from ..daily_game_cap import guard_game_data
from ..rate_limits import data_read_limit
from ..idempotency import lookup_processed, record_processed, should_short_circuit
from ..schemas import PokemonCreate, PokemonResponse
from .. import schemas
from .pokemon import add_pokemon as add_pokemon_to_game


router = APIRouter()


def _route_named(db: Session, version_id: int, name: str, *, case_insensitive: bool = True):
    """First route of a version with this name (cached rows, id order)."""
    wanted = name.lower()
    for route in reference_data(db).routes_for_version(version_id):
        route_name = route.name or ""
        if (route_name.lower() if case_insensitive else route_name) == wanted:
            return route
    return None


def _game_for_version(db: Session, version_id: int) -> str:
    """The version's name, so routes count against the daily cap as the same game as its trainers and gyms."""
    version = reference_data(db).version_by_id(version_id)
    return version.version_name if version is not None else f"version-{version_id}"


@router.get("/game-files/{game_file_id}/routes", status_code=200)
def ordered_route_list(game_file_id: int, user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    game_file = verify_game_file(game_file_id, user, db)
    version = reference_data(db).version_by_name(game_file.game_name)
    if version is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot find version name associated with game file!")

    return {"data": version.locations_ordered}


def build_pokemon_route_index(routes, locations_ordered) -> dict[str, list[str]]:
    """Map each location in locations_ordered to the Pokemon encounterable there.

    Derived routes (sub-areas like cave floors) are folded into their parent
    location, since the Routes page only lists locations_ordered entries and
    shows sub-areas inside the parent's card. Routes that match no listed
    location are skipped. Keys use the locations_ordered spelling.
    """
    by_lower = {loc.lower(): loc for loc in (locations_ordered or [])}
    index: dict[str, set[str]] = {}
    for route in routes:
        derives_from = getattr(route, "derives_from", None)
        location = by_lower.get((derives_from or route.name or "").lower())
        if location is None:
            continue
        names = index.setdefault(location, set())
        for enc in route.data or []:
            if enc and isinstance(enc[0], dict) and enc[0].get("name"):
                names.add(enc[0]["name"].lower())
    return {loc: sorted(names) for loc, names in index.items() if names}


# Which Pokemon can be found on each route, for filtering routes by Pokemon.
# Three path segments so it can't collide with /{version_id}/{route_} below.
@router.get("/versions/{version_id}/pokemon-index", status_code=200)
@data_read_limit
def get_pokemon_route_index(request: Request, version_id: int, db: Session = Depends(get_db)):
    guard_game_data(request, _game_for_version(db, version_id))
    ref = reference_data(db)
    version = ref.version_by_id(version_id)
    if version is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Version not found!")

    routes = ref.routes_for_version(version_id)
    return {"index": build_pokemon_route_index(routes, version.locations_ordered)}

@router.get("/{version_id}/{route_}", status_code=200)
@data_read_limit
def get_route_encounters(request: Request, version_id: int, route_: str, db: Session = Depends(get_db)):
    """Get route encounters by route_id (integer) or route_name (string)."""
    guard_game_data(request, _game_for_version(db, version_id))
    try:
        route_id = int(route_)
        route = next(
            (r for r in reference_data(db).routes_for_version(version_id) if r.id == route_id),
            None,
        )
    except ValueError:
        route = _route_named(db, version_id, route_, case_insensitive=False)

    if route is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Route not found!")

    return {"route": route.name, "data": route.data, "route_id": route.id}


@router.get("/game-files/{game_file_id}/route-progress")
def get_route_progress(game_file_id: int, user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    game_file = verify_game_file(game_file_id, user, db)
    return {"routes_discovered": game_file.route_progress}


def _parent_location(version, derives_from: str):
    """The locations_ordered entry a derived route belongs to (case-insensitive)."""
    wanted = derives_from.lower()
    return next((loc for loc in (version.locations_ordered or []) if loc.lower() == wanted), None)


def get_upcoming_routes_list(game_file: models.GameFiles, db: Session) -> list[str]:
    """locations_ordered minus route_progress, one entry removed per visit."""
    version = reference_data(db).version_by_name(game_file.game_name)
    if version is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Version not found!")

    upcoming_routes = list(version.locations_ordered or [])
    for route in game_file.route_progress or []:
        if route in upcoming_routes:
            upcoming_routes.remove(route)
    return upcoming_routes


@router.get("/game-files/{game_file_id}/upcoming_routes")
def get_upcoming_routes(game_file_id: int, user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Get upcoming routes by finding the difference between ordered locations and route progress."""
    game_file = verify_game_file(game_file_id, user, db)
    return {"upcoming_routes": get_upcoming_routes_list(game_file, db)}


@router.get("/game-files/{game_file_id}/derived-routes/{route_name}", status_code=200)
def get_derived_routes(game_file_id: int, route_name: str, user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Get all routes that are derived from a given route name (which is in locations_ordered)."""
    game_file = verify_game_file(game_file_id, user, db)
    version = reference_data(db).version_by_name(game_file.game_name)
    if version is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Version not found!")

    wanted = route_name.lower()
    route_names = [
        route.name
        for route in reference_data(db).routes_for_version(version.version_id)
        if route.derives_from is not None and route.derives_from.lower() == wanted
    ]
    return {"derived_routes": route_names}


@router.get("/game-files/{game_file_id}/parent-route/{route_name}", status_code=200)
def get_parent_route(game_file_id: int, route_name: str, user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Get the parent route (from locations_ordered) for a derived route."""
    game_file = verify_game_file(game_file_id, user, db)
    version = reference_data(db).version_by_name(game_file.game_name)
    if version is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Version not found!")

    route = _route_named(db, version.version_id, route_name)
    if route is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Route not found!")

    if route.derives_from:
        parent_route = _parent_location(version, route.derives_from)
        if parent_route:
            return {"parent_route": parent_route, "is_derived": True}

    return {"parent_route": None, "is_derived": False}


@router.post("/game-files/{game_file_id}/route-progressed/{route}", status_code=201)
def add_route(game_file_id: int, route: str, include_parent: bool = False, user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Add a route to route_progress. If the route is a derived route and include_parent is True, also add the parent route."""
    game_file = verify_game_file(game_file_id, user, db)
    version = reference_data(db).version_by_name(game_file.game_name)
    if version is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Version not found!")

    route_progress = list(game_file.route_progress) if game_file.route_progress is not None else []
    routes_to_add = []
    parent_route = None

    route_obj = _route_named(db, version.version_id, route)
    if route_obj is not None and route_obj.derives_from:
        # Derived routes (sub-areas) aren't in locations_ordered themselves.
        parent_route = _parent_location(version, route_obj.derives_from)
        if include_parent and parent_route and parent_route not in route_progress:
            routes_to_add.append(parent_route)
        if route not in route_progress:
            routes_to_add.append(route)
    else:
        upcoming_routes = get_upcoming_routes_list(game_file, db)
        if route not in upcoming_routes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Route '{route}' is not in upcoming routes. Cannot add duplicate or invalid route."
            )
        # Allow duplicate entries — a route can appear multiple times in
        # locations_ordered (e.g. revisiting a city) and each visit needs
        # its own entry in route_progress so it is removed from upcoming.
        routes_to_add.append(route)

    route_progress.extend(routes_to_add)
    setattr(game_file, 'route_progress', route_progress)
    db.commit()
    db.refresh(game_file)

    message = f"Route '{route}' added to progress"
    if include_parent and parent_route:
        message += f", and parent route '{parent_route}' added to progress"

    return {"message": message, "route_progress": route_progress}


# TODO: decide whether catching on a route should also mark the route as
# progressed, or require add_route first.
@router.post("/game-files/{game_file_id}/route-pokemon/{route_name}", status_code=201)
def add_pokemon_from_route(
    game_file_id: int,
    route_name: str,
    pokemon: PokemonCreate,
    allow_off_route: bool = False,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
):
    """
    Add a pokemon that was encountered on a specific route.
    Validates that the pokemon exists in that route's encounter data
    (unless allow_off_route is set, e.g. for gift/static/traded catches that
    aren't in the wild encounter table), then delegates creation to the
    pokemon router logic.
    """
    game_file = verify_game_file(game_file_id, user, db)

    existing_id = lookup_processed(db, idempotency_key)
    if should_short_circuit(idempotency_key, existing_id):
        existing = db.query(models.OwnedPokemon).filter_by(id=existing_id).first()
        if existing is None:
            return Response(status_code=204)
        return PokemonResponse.model_validate(existing)

    version = reference_data(db).version_by_name(game_file.game_name)

    if version is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Version not found for this game.",
        )

    route = _route_named(db, version.version_id, route_name, case_insensitive=False)

    # Zero-encounter locations (towns, story spots, etc.) have no Route row.
    # For off-route catches that's fine — we still log caught_on from the given
    # name. Only reject a missing route for normal on-route catches.
    if route is None and not allow_off_route:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Route not found for this game.",
        )

    full_data_pokemon = reference_data(db).pokemon_by_id(pokemon.poke_id)

    if full_data_pokemon is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Error finding pokemon details! Ensure poke_id is accurate.",
        )

    # Ensure this pokemon can actually be encountered on this route.
    # Skipped for off-route catches (gifts, statics, trades, etc.) which are
    # intentionally logged on a route despite not being in its wild encounters.
    # route.data format: [[{"name": pokemon_name}, {"min_level": min_level}, {"max_level": max_level}, {"game_name": game_name}, {"region_name": region_name}, [encounter_details...]], ...]
    if not allow_off_route:
        route_data_value = getattr(route, "data", None)
        encounter_names = {enc[0].get("name") for enc in (route_data_value or []) if enc and len(enc) > 0 and isinstance(enc[0], dict) and "name" in enc[0]}
        pokemon_forms = set(full_data_pokemon.forms or [])
        if not pokemon_forms.intersection(encounter_names):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Pokemon '{full_data_pokemon.name}' is not an encounter on this route.",
            )

    # Set caught_on to the route name. Use the stored route name when the route
    # exists; otherwise fall back to the normalized name we were given (off-route
    # catch on a location with no Route row).
    route_name = str(route.name) if route is not None else route_name.lower()
    pokemon_with_route = schemas.PokemonCreate(
        poke_id=pokemon.poke_id,
        nickname=pokemon.nickname,
        nature=pokemon.nature,
        ability=pokemon.ability,
        level=pokemon.level,
        gender=pokemon.gender,
        status=pokemon.status,
        caught_on=route_name
    )

    created = add_pokemon_to_game(game_file_id, pokemon_with_route, db)
    record_processed(db, idempotency_key, "owned_pokemon", created.id)
    db.commit()
    return created