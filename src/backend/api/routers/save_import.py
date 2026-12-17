"""Save file import router.
Handles parsing .sav files and creating/updating game files from them.
"""
import logging
import re
from fastapi import APIRouter, HTTPException, Depends, UploadFile, File, status
from sqlalchemy.orm import Session
from ...db import models
from ..dependencies import get_db, get_current_user
from ..schemas import (
    GameFileResponse,
    ParsedSavePreview,
    CreateFromSaveRequest,
    UpdateFromSaveRequest,
    UpdateFromSaveResponse,
    MergePreviewResponse,
    MergeRowRef,
    UncertainMatch,
)
from ..route_progress_inference import InferredRoute, order_inferred
from ..save_import import parse_save_file
from ..seen_candidates import route_timeline
from ..candidate_routes import candidate_routes, family_routes, no_match_routes, suggest_picks
from ..gym_slots import gym_slot
from ..save_merge import ExistingRow, IncomingMon, MergePlan, apply_known_routes, out_of_party, plan_merge
from ..save_apply import (
    apply_route_progress,
    moved_out_of_death_box,
    rows_in_death_boxes,
    suggest_death_boxes,
)
from ..utils import (
    enforce_guest_game_file_limit,
    verify_game_file,
    to_game_file_response,
)
from .gyms import get_trainer_data_filename, get_game_names_for_trainer_data

logger = logging.getLogger(__name__)

router = APIRouter()

MAX_FILE_SIZE = 1 * 1024 * 1024  # 1 MB


@router.post("/parse-save", response_model=ParsedSavePreview)
async def parse_save(
    file: UploadFile = File(...),
    game_file_id: int | None = None,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Parse a .sav file and return a preview without writing to DB.

    With ``game_file_id`` (update mode), route suggestions for a location
    that covers several routes skip routes that game file already has.
    """
    CHUNK_SIZE = 8192
    contents = bytearray()
    while True:
        chunk = await file.read(CHUNK_SIZE)
        if not chunk:
            break
        contents.extend(chunk)
        if len(contents) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="File too large. Maximum size is 1 MB.",
            )

    if len(contents) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File is empty.",
        )

    contents = bytes(contents)

    route_progress = None
    version_name = None
    if game_file_id is not None:
        game_file = verify_game_file(game_file_id, user, db)
        route_progress = list(game_file.route_progress or [])
        version_name = game_file.game_name

    try:
        preview = parse_save_file(contents, route_progress)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not parse save file: {e}",
        )
    except Exception:
        logger.exception("Unexpected error parsing save file")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not parse save file. Make sure it's a valid .sav from Pokemon Gen 1-6.",
        )

    if game_file_id is not None:
        # Pokémon the run already has keep the route it has for them, so
        # the preview doesn't ask where they were caught again.
        apply_known_routes(preview["pokemon"], _existing_rows(game_file_id, db))

    # Before the user picks Red or Blue, a catch could come from either one.
    possible_versions = [version_name] if version_name else list(preview.get("compatible_versions") or [])
    version_name = version_name or (possible_versions or [None])[0]
    if version_name:
        ordered, parents, names = _route_context(possible_versions, db)
        inferred = [InferredRoute(**r) for r in preview.get("inferred_routes") or []]
        preview["inferred_routes"] = [r.as_dict() for r in order_inferred(inferred, ordered, parents)]
        caught: dict[str, list[str]] = {}
        for p in preview["pokemon"]:
            if p.get("caught_on"):
                caught.setdefault(p["caught_on"], []).append(p.get("save_key"))
        gyms = _beaten_gym_slots(version_name, preview.get("badges") or [], ordered, db)
        timeline = route_timeline(ordered, parents, caught, {r.slug for r in inferred},
                                  set(route_progress or []), names, gyms,
                                  _beaten_gym_types(version_name, preview.get("badges") or [], ordered, db))
        if preview.get("game") in CANDIDATE_GAMES:
            _add_candidates(preview, possible_versions, ordered, parents, timeline, db)
        preview["route_timeline"] = timeline
        preview["seen_candidates"] = [e["slug"] for e in timeline if e["status"] == "attention"]

    return preview


@router.post("/create-from-save", response_model=GameFileResponse, status_code=status.HTTP_201_CREATED)
def create_from_save(
    request: CreateFromSaveRequest,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a new game file from a parsed save preview."""
    enforce_guest_game_file_limit(user, db)

    preview = request.parsed_preview

    if request.game_name not in preview.compatible_versions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Game name '{request.game_name}' is not compatible with this save file. "
                   f"Compatible versions: {preview.compatible_versions}",
        )

    gym_progress = _build_gym_progress(request.game_name, preview.badges, db)
    confirmed_routes = getattr(request, "confirmed_routes", None)
    chosen_boxes = getattr(request, "death_boxes", None)
    previews = _with_confirmed_routes(preview.pokemon, confirmed_routes)
    fainted = _fainted_keys(previews, set(chosen_boxes or []), getattr(request, "fainted_keys", None))

    ordered, parents, names = _route_context([request.game_name], db)
    gym_slots = list(_beaten_gym_slots(request.game_name, preview.badges, ordered, db))
    route_progress = apply_route_progress(
        [], _progress_slugs(previews, preview, request, _progress_names(ordered, names), parents) + gym_slots, ordered, parents)

    new_game_file = models.GameFiles(
        user_id=user.id,
        trainer_name=preview.trainer_name,
        game_name=request.game_name,
        starter_selected=None,
        gym_progress=gym_progress,
        route_progress=route_progress,
        last_save_progress=_progress_dict(preview),
    )
    db.add(new_game_file)
    db.flush()

    _create_pokemon_from_preview(new_game_file.id, previews, db, fainted)

    db.commit()
    db.refresh(new_game_file)

    return to_game_file_response(new_game_file)


@router.post("/{game_file_id}/plan-update-from-save", response_model=MergePreviewResponse)
def plan_update_from_save(
    game_file_id: int,
    request: UpdateFromSaveRequest,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Show what update-from-save would change. Writes nothing."""
    game_file = verify_game_file(game_file_id, user, db)
    preview = request.parsed_preview
    _check_compatible(game_file, preview)
    rows, plan, previews = _plan(game_file, preview, request, db)
    by_id = {r.id: r for r in rows}

    if request.death_boxes is not None:
        death_boxes = set(request.death_boxes)
    else:
        death_boxes = suggest_death_boxes({int(k): v for k, v in preview.box_names.items()})
    moved = _moved_out(rows, previews, death_boxes)

    return MergePreviewResponse(
        blocked_reason=plan.blocked_reason,
        update_count=len(plan.update),
        create_count=len(plan.create),
        possibly_gone=[_ref(by_id[i]) for i in plan.missing],
        uncertain_matches=[
            UncertainMatch(
                row=_ref(by_id[row_id]),
                save_key=changes.get("save_key"),
                incoming_name=changes.get("name") or by_id[row_id].name,
                incoming_nickname=changes.get("nickname"),
                incoming_level=changes.get("level") or 1,
            )
            for row_id, changes in plan.low_confidence
        ],
        moved_out_of_death_box=[_ref(r) for r in rows if r.save_key in moved],
        death_boxes=sorted(death_boxes),
        route_progress=list(game_file.route_progress or []),
    )


@router.put("/{game_file_id}/update-from-save", response_model=UpdateFromSaveResponse)
def update_from_save(
    game_file_id: int,
    request: UpdateFromSaveRequest,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update a game file's Pokémon from a save.

    Matches each Pokémon by its save identity, never deletes, and keeps
    Fainted marks and routes the user set. A save that looks like a reset
    or a different run is refused with 409.
    """
    game_file = verify_game_file(game_file_id, user, db)
    preview = request.parsed_preview
    _check_compatible(game_file, preview)
    rows, plan, previews = _plan(game_file, preview, request, db)
    if plan.blocked_reason:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=plan.blocked_reason)

    death_boxes = set(request.death_boxes or [])
    fainted = _fainted_keys(previews, death_boxes, request.fainted_keys)
    moved = _moved_out(rows, previews, death_boxes)

    updates, creates, possibly_gone = resolve_uncertain(plan, rows, previews, set(request.rejected_matches))

    owned = {
        o.id: o for o in db.query(models.OwnedPokemon).filter(
            models.OwnedPokemon.game_file_id == game_file_id
        ).all()
    }
    for row_id, changes in updates:
        row = owned.get(row_id)
        if row is None:
            continue
        if changes.get("save_key") in fainted:
            changes = {**changes, "status": "Fainted"}
        _apply_changes(row, changes, db)

    _create_pokemon_from_preview(game_file_id, creates, db, fainted)

    for row_id in out_of_party(rows, possibly_gone):
        row = owned.get(row_id)
        if row is not None:
            row.status = models.Status.STORED
            row.save_storage = row.save_box = row.save_slot = None

    ordered, parents, names = _route_context([game_file.game_name], db)
    gym_slots = list(_beaten_gym_slots(game_file.game_name, preview.badges, ordered, db))
    game_file.route_progress = apply_route_progress(
        list(game_file.route_progress or []),
        _progress_slugs(previews, preview, request, _progress_names(ordered, names), parents) + gym_slots,
        ordered, parents)

    save_based = _build_gym_progress(game_file.game_name, preview.badges, db)
    existing = game_file.gym_progress or []
    game_file.gym_progress = _merge_gym_progress(existing, save_based)
    game_file.last_save_progress = _progress_dict(preview)

    db.commit()
    db.refresh(game_file)

    response = UpdateFromSaveResponse(**to_game_file_response(game_file).model_dump())
    response.possibly_gone = possibly_gone
    response.moved_out_of_death_box = [r.id for r in rows if r.save_key in moved]
    return response


# Merge helpers

def resolve_uncertain(
    plan: MergePlan,
    rows: list[ExistingRow],
    previews: list[dict],
    rejected: set[int],
) -> tuple[list[tuple[int, dict]], list[dict], list[int]]:
    """Fold the user's answers on uncertain matches into the plan.

    Accepted pairs become updates. A rejected pair is a different Pokémon:
    the row is kept (and reported as possibly gone if it came from a save)
    and the save's Pokémon is created as new. Returns (updates, creates,
    possibly_gone).
    """
    by_id = {r.id: r for r in rows}
    updates = list(plan.update)
    creates = list(plan.create)
    possibly_gone = list(plan.missing)
    claimed: set[int] = set()
    for row_id, changes in plan.low_confidence:
        if row_id not in rejected:
            updates.append((row_id, changes))
            continue
        for i, p in enumerate(previews):
            if i not in claimed and p.get("save_key") == changes.get("save_key") and p.get("level") == changes.get("level"):
                claimed.add(i)
                creates.append(p)
                break
        if by_id[row_id].save_key is not None:
            possibly_gone.append(row_id)
    return updates, creates, possibly_gone


def _check_compatible(game_file: models.GameFiles, preview: ParsedSavePreview) -> None:
    if game_file.game_name not in preview.compatible_versions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"This save file is from {preview.game} but this game file is "
                   f"'{game_file.game_name}'. Upload a save from the correct game.",
        )


def _progress_dict(preview) -> dict | None:
    progress = getattr(preview, "progress", None)
    if progress is None:
        return None
    return progress.model_dump() if hasattr(progress, "model_dump") else dict(progress)


def _preview_dicts(pokemon) -> list[dict]:
    return [p.model_dump() if hasattr(p, "model_dump") else dict(p) for p in pokemon]


def _with_confirmed_routes(pokemon, confirmed: dict | None) -> list[dict]:
    """Preview dicts with caught_on replaced by the user's confirmed route."""
    out = _preview_dicts(pokemon)
    for p in out:
        key = p.get("save_key")
        if confirmed is not None and key in confirmed:
            p["caught_on"] = confirmed[key]
    return out


def _progress_slugs(previews: list[dict], preview, choices, names: set[str],
                    parents: dict[str, str] | None = None) -> list[str]:
    """Routes an import adds to route_progress (D2 spec 2026-11-12).

    Every catch's route (after the user's area picks; an old client's null
    still drops one), the inferred routes (all of them, unless an old client
    sent its own list), and the routes the user marked seen.
    """
    parents = parents or {}
    slugs = [p["caught_on"] for p in previews if p.get("caught_on")]
    inferred = choices.confirmed_inferred
    if inferred is None:
        # A trainer route the screen offered as Seen arrives through
        # seen_routes, or not at all if the user unticked it.
        offered = {e.slug for e in getattr(preview, "route_timeline", None) or [] if e.status == "attention"}
        inferred = [r.slug for r in preview.inferred_routes or []
                    if parents.get(r.slug, r.slug) not in offered]
    slugs += _known_routes(list(inferred), names)
    slugs += _known_routes(list(choices.seen_routes or []), names)
    return slugs


def _progress_names(ordered: list[str], names: set[str]) -> set[str]:
    """Slugs an import may add to route progress: route rows plus the story
    locations the timeline shows. A location like SS Anne (no wild Pokémon)
    or Lost Tower (only floor rows) has no row of its own but is a real
    place the player passed."""
    return set(names) | set(ordered)


def _known_routes(slugs: list[str], names: set[str]) -> list[str]:
    """Slugs limited to the version's real routes."""
    return [s for s in slugs if s in names]


def _fainted_keys(previews: list[dict], death_boxes: set[int], fainted_keys) -> set[str]:
    incoming = [IncomingMon(p.get("save_key"), p) for p in previews]
    return set(fainted_keys or []) | rows_in_death_boxes(incoming, death_boxes)


# Games whose saves record no catch location, so each Pokémon gets the routes
# its family can be met on instead.
CANDIDATE_GAMES = {"Red/Blue", "Yellow", "Gold/Silver"}


def _add_candidates(preview: dict, game_names: list[str], ordered: list[str], parents: dict[str, str],
                    timeline: list[dict], db: Session) -> None:
    """Possible routes for each Pokémon the player caught, a pre-filled pick
    where only one fits, and a no_match mark on timeline routes no owned
    Pokémon could have come from.

    ``game_names`` are the versions the save could be (Red and Blue share a
    save format); a route's species are pooled across them so each version's
    exclusives are found."""
    versions = db.query(models.Version).filter(models.Version.version_name.in_(game_names)).all()
    if not versions:
        return
    species: dict[str, list[str]] = {}
    for r in db.query(models.Route).filter(models.Route.version_id.in_([v.version_id for v in versions])).all():
        species.setdefault(r.name, []).extend(_catchable_species(r.data))
    fam = family_routes(species, lambda r: parents.get(r, r))
    mons = [p for p in preview["pokemon"]
            if p.get("save_key") and not p.get("caught_on") and p.get("ot_is_player")
            and p.get("origin_kind") == "unknown"]
    reached = [e["slug"] for e in timeline]
    cands = candidate_routes([(p["save_key"], p["poke_id"]) for p in mons], reached, ordered, fam)
    picks = suggest_picks(cands, set(reached))
    for p in mons:
        p["route_suggestion"] = {"kind": "candidates", "slugs": cands[p["save_key"]],
                                 "chosen": picks[p["save_key"]], "gift_label": None}
    attention = [e["slug"] for e in timeline if e["status"] == "attention"]
    empty = no_match_routes(attention, fam, [p["poke_id"] for p in mons])
    for e in timeline:
        if e["slug"] in empty:
            e["no_match"] = True


def _catchable_species(data) -> list[str]:
    """Species on a route row the player can catch or be given (route.data
    entries are [species, ..., methods]); in-game trades don't count, since
    a traded Pokémon carries the NPC as its trainer."""
    out = []
    for entry in data or []:
        if not entry or not isinstance(entry[0], dict) or "name" not in entry[0]:
            continue
        methods = {m.get("method") for m in (entry[5] if len(entry) > 5 else []) if isinstance(m, dict)}
        if methods and methods <= {"npc-trade"}:
            continue
        out.append(entry[0]["name"])
    return out


def _route_context(game_names: list[str], db: Session) -> tuple[list[str], dict[str, str], set[str]]:
    """locations_ordered, sub-area -> parent map, and route names.

    Before the user picks a version, ``game_names`` is every version the save
    could be. Paired versions share one story order (checked
    for every pair), so the first version's is used; sub-areas and route names
    are pooled, since a pair can differ there (HeartGold's Embedded Tower
    Kyogre room vs SoulSilver's Groudon room).
    """
    versions = db.query(models.Version).filter(models.Version.version_name.in_(game_names)).all()
    versions.sort(key=lambda v: game_names.index(v.version_name))
    if not versions:
        return [], {}, set()
    ordered = list(versions[0].locations_ordered or [])
    by_lower = {loc.lower(): loc for loc in ordered}
    parents, names = {}, set()
    ids = [v.version_id for v in versions]
    for route in db.query(models.Route).filter(models.Route.version_id.in_(ids)).all():
        names.add(route.name)
        if route.derives_from and route.name not in ordered:
            parent = by_lower.get(route.derives_from.lower())
            if parent:
                parents[route.name] = parent
    return ordered, parents, names


def _existing_rows(game_file_id: int, db: Session) -> list[ExistingRow]:
    owned = db.query(models.OwnedPokemon).filter(models.OwnedPokemon.game_file_id == game_file_id).all()
    rows = [
        ExistingRow(
            id=o.id, save_key=o.save_key, name=o.name,
            status=o.status.value if hasattr(o.status, "value") else str(o.status),
            caught_on=o.caught_on, route_source=o.route_source,
            poke_id=o.poke_id, level=o.level, nickname=o.nickname,
            save_storage=o.save_storage, save_box=o.save_box, save_slot=o.save_slot,
        )
        for o in owned
    ]
    return rows


def _plan(game_file, preview, request, db) -> tuple[list[ExistingRow], MergePlan, list[dict]]:
    previews = _with_confirmed_routes(preview.pokemon, request.confirmed_routes)
    rows = _existing_rows(game_file.id, db)
    _, _, names = _route_context([game_file.game_name], db)
    plan = plan_merge(
        rows,
        [IncomingMon(p.get("save_key"), p) for p in previews],
        game_file.last_save_progress,
        _progress_dict(preview),
        valid_slugs=names or None,
        adopt_keyless=True,
    )
    return rows, plan, previews


def _moved_out(rows: list[ExistingRow], previews: list[dict], death_boxes: set[int]) -> set[str]:
    if not death_boxes:
        return set()
    previous = {r.save_key: r.save_box for r in rows if r.save_key and r.save_storage == "box"}
    return moved_out_of_death_box(previous, [IncomingMon(p.get("save_key"), p) for p in previews], death_boxes)


def _ref(row: ExistingRow) -> MergeRowRef:
    return MergeRowRef(id=row.id, name=row.name, nickname=row.nickname,
                       level=row.level, caught_on=row.caught_on)


def _apply_changes(row: models.OwnedPokemon, changes: dict, db: Session) -> None:
    """Write a merge update onto an owned row."""
    poke_id = changes.get("poke_id")
    base_pokemon = None
    if poke_id is not None and poke_id != row.poke_id:
        base_pokemon = db.query(models.AllPokemon).filter(models.AllPokemon.poke_id == poke_id).first()
        if base_pokemon is not None:  # evolved
            row.poke_id = base_pokemon.poke_id
            row.name = base_pokemon.name
            row.types = base_pokemon.types
            row.evolution_data = base_pokemon.evolution_data
    if "ability" in changes:
        if base_pokemon is None:
            base_pokemon = db.query(models.AllPokemon).filter(models.AllPokemon.poke_id == row.poke_id).first()
        abilities = (base_pokemon.abilities or []) if base_pokemon is not None else []
        row.ability = _resolve_ability(changes["ability"], abilities, db)
    if "nature" in changes:
        row.nature = _nature(changes["nature"])
    if "status" in changes:
        row.status = _status(changes["status"])
    for key in ("nickname", "level", "moves", "ivs", "evs", "held_item", "save_key", "egg_location_id",
                "save_storage", "save_box", "save_slot", "caught_on", "met_location_id", "origin_kind",
                "route_source"):
        if key in changes:
            setattr(row, key, changes[key])


def _nature(value):
    if not value:
        return None
    try:
        return models.Nature(value)
    except (ValueError, KeyError):
        return None


def _status(value):
    try:
        return models.Status(value)
    except (ValueError, KeyError):
        return models.Status.UNKNOWN


def _gym_rows(game_name: str, badges: list[str], db: Session) -> list:
    """The Gym rows for the badges a save has, in gym order. Unknown badges are skipped."""
    if not badges:
        return []

    trainer_data_filename = get_trainer_data_filename(game_name)
    shared_game_names = get_game_names_for_trainer_data(trainer_data_filename)

    # Older gym rows used unofficial BW names (Beetle/Icicle).
    _badge_fallbacks = {
        "Insect Badge": "Beetle Badge",
        "Freeze Badge": "Icicle Badge",
    }

    rows = []
    for badge in badges:
        badge_full = f"{badge} Badge"
        gym = db.query(models.Gym).filter(
            models.Gym.game_name.in_(shared_game_names),
            models.Gym.badge_name == badge_full,
        ).first()
        if gym is None and badge_full in _badge_fallbacks:
            gym = db.query(models.Gym).filter(
                models.Gym.game_name.in_(shared_game_names),
                models.Gym.badge_name == _badge_fallbacks[badge_full],
            ).first()
        if gym is None:
            logger.warning(f"Badge '{badge}' not found in Gym table for games {shared_game_names}")
            continue
        rows.append(gym)
    rows.sort(key=lambda g: int(g.gym_number))
    return rows


def _build_gym_progress(game_name: str, badges: list[str], db: Session) -> list[dict]:
    """Build gym_progress array by looking up badge names in the Gym table.

    Returns a list of {"gym_number": str, "location": str, "badge_name": str} dicts,
    ordered by gym_number. Badges not found in the Gym table are skipped.
    """
    return [
        {"gym_number": str(g.gym_number), "location": str(g.location), "badge_name": str(g.badge_name)}
        for g in _gym_rows(game_name, badges, db)
    ]


def _beaten_gym_slots(game_name: str, badges: list[str], ordered: list[str], db: Session) -> dict[str, str]:
    """Route slot of each gym the save has the badge for -> "<Badge> from <leader>"."""
    out: dict[str, str] = {}
    for g in _gym_rows(game_name, badges, db):
        slot = gym_slot(str(g.location), ordered)
        if slot:
            leader = f" from {g.trainer_name}" if getattr(g, "trainer_name", None) else ""
            out.setdefault(slot, f"{g.badge_name}{leader}")
    return out


def _beaten_gym_types(game_name: str, badges: list[str], ordered: list[str], db: Session) -> dict[str, str]:
    """Route slot of each gym the save has the badge for -> the gym's type (its colour)."""
    out: dict[str, str] = {}
    for g in _gym_rows(game_name, badges, db):
        slot = gym_slot(str(g.location), ordered)
        if slot and getattr(g, "badge_type", None):
            out.setdefault(slot, g.badge_type)
    return out


def _merge_gym_progress(existing: list[dict], save_based: list[dict]) -> list[dict]:
    """Merge gym progress: never remove gyms. Add new ones from save."""
    by_num: dict[str, dict] = {}
    for g in existing:
        by_num[g["gym_number"]] = g
    for g in save_based:
        by_num[g["gym_number"]] = g
    result = list(by_num.values())
    result.sort(key=lambda g: int(g["gym_number"]))
    return result


def _resolve_ability(imported: str | None, pokemon_abilities: list[str], db: Session) -> str | None:
    """
    Validate and normalize an imported ability string.

    Normalization: strip ' (Hidden)' suffix, lowercase, spaces→hyphens.
    Resolution order:
      1. Gen 3 slot placeholder ("ability slot 1/2") → look up by index in pokemon_abilities.
      2. If normalized form is in the Pokemon's own ability list → use it.
      3. If it exists in the global Ability table → use it (valid cross-ability, e.g. event).
      4. Otherwise → None (unrecognized).
    """
    if not imported:
        # Gen 1/2 have no ability mechanic — default to the Pokemon's first ability
        return pokemon_abilities[0] if pokemon_abilities else None

    # Normalize: strip hidden marker, lowercase, spaces/underscores → hyphens
    normalized = re.sub(r'\s*\(hidden\)\s*$', '', imported, flags=re.IGNORECASE)
    normalized = normalized.strip().lower()
    normalized = re.sub(r'[\s_]+', '-', normalized)
    normalized = re.sub(r'-+', '-', normalized)

    # 1. Gen 3 slot placeholder: "ability-slot-1" or "ability-slot-2"
    #    Resolve to the actual ability by index from the Pokemon's ability list.
    slot_match = re.match(r'^ability-slot-(\d+)$', normalized)
    if slot_match:
        slot_idx = int(slot_match.group(1)) - 1  # 1-indexed → 0-indexed
        if pokemon_abilities and 0 <= slot_idx < len(pokemon_abilities):
            return pokemon_abilities[slot_idx]
        return None

    # Unknown ID placeholder: "ability-#12" — can't resolve without a name
    if re.match(r'^ability-#\d+$', normalized):
        return None

    # 2. In the Pokemon's own ability list (already kebab-case, lowercase)
    if normalized in (pokemon_abilities or []):
        return normalized

    # 3. Known ability in the global table
    known = db.query(models.Ability).filter(models.Ability.name == normalized).first()
    if known:
        return normalized

    return None


def _create_pokemon_from_preview(
    game_file_id: int,
    pokemon_list: list,
    db: Session,
    fainted_keys: set[str] | None = None,
) -> None:
    """Create OwnedPokemon records from parsed pokemon preview data.

    Looks up types and evolution_data from AllPokemon table.
    Skips pokemon whose species_id is not found in the DB.
    ``fainted_keys`` (save keys) are created with status Fainted.
    """
    fainted_keys = fainted_keys or set()
    for pkmn_data in _preview_dicts(pokemon_list):
        poke_id = pkmn_data.get("poke_id")
        name = pkmn_data.get("name")

        base_pokemon = db.query(models.AllPokemon).filter(
            models.AllPokemon.poke_id == poke_id
        ).first()

        if base_pokemon is None:
            logger.warning(f"Skipping pokemon with poke_id={poke_id} ({name}): not found in AllPokemon table")
            continue

        ability = _resolve_ability(pkmn_data.get("ability"), base_pokemon.abilities or [], db)
        key = pkmn_data.get("save_key")
        if key and key in fainted_keys:
            status_enum = models.Status.FAINTED
        else:
            status_enum = _status(pkmn_data.get("status"))
        caught_on = pkmn_data.get("caught_on")

        owned = models.OwnedPokemon(
            game_file_id=game_file_id,
            poke_id=base_pokemon.poke_id,
            name=base_pokemon.name,
            nickname=pkmn_data.get("nickname"),
            nature=_nature(pkmn_data.get("nature")),
            ability=ability,
            types=base_pokemon.types,
            level=pkmn_data.get("level"),
            gender=None,
            status=status_enum,
            caught_on=caught_on,
            evolution_data=base_pokemon.evolution_data,
            ivs=pkmn_data.get("ivs"),
            evs=pkmn_data.get("evs"),
            moves=pkmn_data.get("moves"),
            held_item=pkmn_data.get("held_item"),
            save_key=key,
            met_location_id=pkmn_data.get("met_location_id"),
            egg_location_id=pkmn_data.get("egg_location_id"),
            origin_kind=pkmn_data.get("origin_kind"),
            route_source="save" if caught_on else None,
            save_storage=pkmn_data.get("save_storage"),
            save_box=pkmn_data.get("save_box"),
            save_slot=pkmn_data.get("save_slot"),
        )
        db.add(owned)
