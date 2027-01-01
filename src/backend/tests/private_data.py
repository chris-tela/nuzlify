"""Which tests need Nuzlify's private data, and what to do when it's missing.

The full game data lives in the private `nuzlify-data` repository (see
private-data.txt at the repository root). Contributors run the tests against
the public sample in sample-data/ instead, so tests that check a whole private
dataset are skipped there, with a reason naming the missing file.

Set NUZLIFY_REQUIRE_FULL_DATA=1 (as nuzlify-data's own CI does) to turn those
skips into failures.

To mark a new test: add its test file, or one test's node id, to
REQUIREMENTS with the repository-relative files it reads.
"""
from __future__ import annotations

import os
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]

_RH = "src/data/rom_hacks"
_TR = "src/backend/data/trainer_routes"
_CW = "src/backend/data/location_crosswalk"
_RN = "src/backend/tests/data"
_RM = "src/frontend/public/route-maps"

# Key: a test file (whole module) or a node id prefix (one test or class).
REQUIREMENTS: dict[str, list[str]] = {
    # Whole modules
    "tests/test_trainer_routes.py": [f"{_TR}/emerald.json", f"{_TR}/crystal.json", f"{_TR}/platinum.json"],
    "tests/test_crosswalk_files.py": [f"{_CW}/emerald.json", f"{_CW}/x-y.json"],
    "tests/test_gold_silver_trainer_progress.py": [f"{_TR}/gold-silver.json", f"{_RN}/route_names_gold-silver.json"],
    # The export script loads every route map when it is imported; the sample has Gen 1-5 only.
    "tests/test_export_public_maps.py": [f"{_RM}/x-y.json", f"{_RM}/sun-moon.json", f"{_RM}/bb2-vw2-redux.json",
                                             f"{_RM}/odyssey.json"],
    "tests/test_run_and_bun_parsers.py": [f"{_RH}/pokemon_run_and_bun/trainers/trainers.json"],
    "tests/test_heart_and_soul_parsers.py": [f"{_RH}/pokemon_heart_and_soul/trainers/trainers.json"],
    "tests/test_emerald_kaizo_parsers.py": [f"{_RH}/pokemon_emerald_kaizo/trainers/trainers.json"],
    "tests/test_renegade_platinum_parsers.py": [
        f"{_RH}/pokemon_renegade_platinum/trainers/trainers.json",
        f"{_RH}/pokemon_renegade_platinum/source/wild_pokemon.txt",
    ],
    "tests/test_bb2_vw2_redux_parsers.py": [f"{_RH}/pokemon_bb2_vw2_redux/trainers/trainers.json"],
    "tests/test_odyssey_parsers.py::TestFullData": [f"{_RH}/pokemon_odyssey/trainers/trainers.json"],
    "tests/test_radical_red_parsers.py::TestFullData": [f"{_RH}/pokemon_radical_red/trainers/trainers.json"],
    "tests/test_sacred_gold_storm_silver_parsers.py::TestFullData": [
        f"{_RH}/pokemon_sacred_gold_storm_silver/trainers/trainers.json",
    ],
    # Single tests and classes
    "tests/test_emerald_kaizo_parsers.py::TestFullMastersheet": [f"{_RH}/pokemon_emerald_kaizo/source/ek-mastersheet.txt"],
    "tests/test_route_progress_inference.py::test_one_to_many_locations_are_skipped": [f"{_CW}/emerald.json"],
    "tests/test_route_progress_inference.py::test_version_specific_grunts_count_once": [f"{_CW}/emerald.json"],
    "tests/test_romhack_species.py::test_complete_charizard_is_fire_dragon": [f"{_RH}/pokemon_renegade_platinum/species"],
    "tests/test_romhack_species.py::test_redux_complete_charizard_is_fire_dragon": [f"{_RH}/pokemon_bb2_vw2_redux/species"],
    "tests/test_gen6_trainer_progress.py::test_trainers_land_on_their_routes": [f"{_TR}/x-y.json", f"{_CW}/x-y.json"],
    "tests/test_gen6_trainer_progress.py::test_every_slug_is_an_app_route_and_the_tables_are_partial": [f"{_TR}/x-y.json", f"{_CW}/x-y.json"],
    "tests/test_item_slugs.py::test_added_items_have_sprites_and_final_slugs": ["src/backend/assets/sprites/items"],
}


def _present(path: Path) -> bool:
    if path.is_dir():
        return any(path.iterdir())
    return path.exists()


def require_full_data() -> bool:
    return os.environ.get("NUZLIFY_REQUIRE_FULL_DATA") == "1"


def missing_for(key_or_nodeid: str, whole_module_only: bool = False) -> list[str]:
    """Private files a module or test needs that aren't in this checkout."""
    missing: list[str] = []
    for key, paths in REQUIREMENTS.items():
        is_module = "::" not in key
        if whole_module_only and not is_module:
            continue
        if key_or_nodeid == key or (not whole_module_only and key_or_nodeid.startswith(key)):
            missing += [p for p in paths if not _present(REPO / p)]
    return sorted(set(missing))
