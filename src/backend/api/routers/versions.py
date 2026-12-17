"""
Version/Generation router.
Handles public endpoints for game versions and generation data.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ...db import models
from ...db.reference_cache import reference_data
from ..dependencies import get_db
from ..save_import import SAVE_GAME_TO_VERSIONS
from ...romhack_species import SPECIES_GENERATION

router = APIRouter()

# Versions the save parser has a game mapping for. Derived from the parser's own
# map so the two can't drift; rom hacks (Unbound) are absent from it entirely.
SAVE_IMPORTABLE_VERSIONS: set[str] = {
    version for versions in SAVE_GAME_TO_VERSIONS.values() for version in versions
}

# Gen 7+ saves are not practically dumpable, so offering a save upload for them
# is a dead end regardless of parser support. Gen 6 stays supported.
MAX_SAVE_IMPORT_GENERATION = 6

# Games no longer offered for new game files.
#
# PokeAPI has no encounter data for BDSP at all: the version resource exists,
# but no location-area lists it, so our route tables are a relabelled copy of
# Diamond's rather than the remakes' own. That cannot be verified or refreshed
# against any source, and the remakes did change encounters (the Grand
# Underground has no Diamond equivalent), so the data is quietly wrong.
#
# Retiring is deliberately soft. These are still returned, flagged `retired`,
# so only the new-game picker hides them: existing game files keep working, and
# the damage calculator still offers them because its trainer data is correct;
# it is the encounter tables that cannot be trusted.
RETIRED_VERSIONS: set[str] = {"brilliant-diamond", "shining-pearl"}


def _version_to_dict(version: models.Version) -> dict:
    """Version row plus whether save-file import/update is possible for it."""
    data = {c.name: getattr(version, c.name) for c in version.__table__.columns}
    data["supports_save_import"] = (
        version.version_name in SAVE_IMPORTABLE_VERSIONS
        and (version.generation_id or 0) <= MAX_SAVE_IMPORT_GENERATION
    )
    # Retired games stay available to whoever already has one, and to features
    # whose data is still sound; only the new-game picker filters on this.
    data["retired"] = version.version_name in RETIRED_VERSIONS
    data["species_generation"] = SPECIES_GENERATION.get(
        version.version_name, version.generation_id
    )
    return data

@router.get("/")
def get_versions(db: Session = Depends(get_db)):
    """Every version, each flagged with whether it is retired.

    Nothing is withheld here: callers decide. The new-game picker skips
    `retired` entries; the damage calculator keeps offering them.
    """
    return [_version_to_dict(v) for v in reference_data(db).versions()]

@router.get("/{version_name}")
def get_version(version_name: str, db: Session = Depends(get_db)):

    version = reference_data(db).version_by_name(version_name)

    if version is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail ="Version cannot be found!")

    return _version_to_dict(version)

@router.get("/generations")
def get_generations(db: Session = Depends(get_db)):
    return reference_data(db).generations()

@router.get("/generations/{generation_id}")
def get_generation(generation_id: int, db: Session = Depends(get_db)):
    
    generation = reference_data(db).generation(generation_id)

    if generation is None:        
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail ="Generation cannot be found!")
    
    return generation

@router.get("/generations/{generation_id}/starters")
def get_starters(generation_id: int, db: Session = Depends(get_db)):

    generation = reference_data(db).generation(generation_id)

    if generation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail ="Generation cannot be found!")

    # The Gen 5 dex starts with Victini, before the starters.
    if generation_id == 5:
        starters = generation.pokemon[1:4]
    else:
        starters = generation.pokemon[0:3]

    return starters

@router.get("/versions/{version_name}/starters")
def get_version_starters(version_name: str, db: Session = Depends(get_db)):
    version = reference_data(db).version_by_name(version_name)
    if version is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Version cannot be found!")

    generation = reference_data(db).generation(version.generation_id)
    if generation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Generation cannot be found!")

    pokedex = version.pokemon_pool or generation.pokemon

    if generation.generation_id == 5:
        return pokedex[1:4]
    return pokedex[0:3]
