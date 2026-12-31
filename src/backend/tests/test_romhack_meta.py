"""Rom hacks register themselves through meta.json (src/backend/romhack_meta.py).

The existing hacks used to be listed by hand in romhack_species.py and the
starters endpoint; these tests pin those old values so moving them into
meta.json changed nothing.
"""
from __future__ import annotations

import json
from pathlib import Path

import romhack_meta
import romhack_species
from backend.api.routers import pokemon as pokemon_router
from backend.api.routers import versions as versions_router
from backend.db import models

# The hand-kept tables these replaced, as they were.
OLD_SPECIES_GENERATION = {
    "unbound": 8, "emerald-kaizo": 3, "run-and-bun": 8, "heart-and-soul": 9,
    "renegade-platinum": 7, "blaze-black-2-redux": 8, "volt-white-2-redux": 8,
}
OLD_STARTERS = {
    "yellow": ["pikachu"],
    "unbound": ["beldum", "larvitar", "gible"],
    "heart-and-soul": ["chikorita", "cyndaquil", "totodile"],
    "emerald-kaizo": ["treecko", "torchic", "mudkip"],
    "run-and-bun": ["treecko", "torchic", "mudkip"],
    "renegade-platinum": ["turtwig", "chimchar", "piplup"],
    "blaze-black-2-redux": ["snivy", "tepig", "oshawott"],
    "volt-white-2-redux": ["snivy", "tepig", "oshawott"],
}
OLD_DEFAULT_VARIANT = {
    "renegade-platinum": "complete", "blaze-black-2-redux": "complete", "volt-white-2-redux": "complete",
}
OLD_OVERLAY_FOLDERS = {
    "renegade-platinum": "pokemon_renegade_platinum",
    "blaze-black-2-redux": "pokemon_bb2_vw2_redux",
    "volt-white-2-redux": "pokemon_bb2_vw2_redux",
}


# Hacks added through meta.json alone since then.
NEW_HACKS = {"odyssey", "radical-red", "sacred-gold", "storm-silver"}


def _old(table: dict) -> dict:
    return {slug: value for slug, value in table.items() if slug not in NEW_HACKS}


def test_existing_hacks_keep_their_mechanics_generation():
    assert _old(romhack_species.SPECIES_GENERATION) == OLD_SPECIES_GENERATION


def test_existing_hacks_keep_their_starters():
    assert _old(pokemon_router._VERSION_STARTER_OVERRIDE) == OLD_STARTERS


def test_existing_hacks_keep_their_variants_and_overlays():
    assert _old(romhack_species.DEFAULT_VARIANT) == OLD_DEFAULT_VARIANT
    assert {slug: path.parent.parent.name for slug, path in _old(romhack_species.OVERLAY_FILES).items()} == OLD_OVERLAY_FOLDERS
    assert all(path.name == "complete_overlay.json" for path in romhack_species.OVERLAY_FILES.values())


def test_the_template_is_not_a_hack():
    assert "_template" not in romhack_meta.all_meta()
    assert "example-hack" not in romhack_meta.by_slug()


def _write_hack(root: Path, folder: str, meta: dict) -> None:
    (root / folder).mkdir(parents=True)
    (root / folder / "meta.json").write_text(json.dumps(meta), encoding="utf-8")


def test_a_new_hack_registers_from_its_meta_json(tmp_path):
    _write_hack(tmp_path, "pokemon_new_hack", {
        "game": "Pokemon New Hack", "slug": "new-hack", "version": "1", "base_game": "Pokemon Emerald",
        "region": "Hoenn", "species_generation": 6, "starters": ["eevee"],
    })
    _write_hack(tmp_path, "pokemon_two_hack", {
        "game": "Pokemon Two", "slugs": ["two-a", "two-b"], "version": "1", "base_game": "x",
        "region": "Unova", "species_generation": 5, "variants": ["complete", "classic"],
    })
    _write_hack(tmp_path, "_template", {"game": "T", "slug": "template", "species_generation": 3})
    (tmp_path / "schema").mkdir()
    _write_hack(tmp_path, "pokemon_broken", {"game": "No slug"})

    assert set(romhack_meta.all_meta(tmp_path)) == {"pokemon_new_hack", "pokemon_two_hack"}
    assert romhack_meta.species_generations(tmp_path) == {"new-hack": 6, "two-a": 5, "two-b": 5}
    assert romhack_meta.starters(tmp_path) == {"new-hack": ["eevee"]}
    assert romhack_meta.default_variants(tmp_path) == {"two-a": "complete", "two-b": "complete"}
    assert romhack_meta.overlay_files(tmp_path)["two-b"] == tmp_path / "pokemon_two_hack" / "species" / "complete_overlay.json"
    assert romhack_meta.folder_for("two-b", tmp_path) == "pokemon_two_hack"


def test_versions_api_reports_the_mechanics_generation():
    version = models.Version(version_id=106, generation_id=15, version_name="run-and-bun",
                             region_name="hoenn", locations_ordered=[], pokemon_pool=[])
    assert versions_router._version_to_dict(version)["species_generation"] == 8
    mainline = models.Version(version_id=1, generation_id=1, version_name="red",
                              region_name="kanto", locations_ordered=[], pokemon_pool=[])
    assert versions_router._version_to_dict(mainline)["species_generation"] == 1


def test_run_and_bun_level_caps_are_unchanged():
    meta = romhack_meta.by_slug()["run-and-bun"]
    caps = meta["level_caps"]
    assert len(caps) == 23
    assert [c["cap"] for c in caps] == [12, 17, 21, 25, 32, 35, 38, 42, 48, 54, 57, 65,
                                        66, 69, 73, 76, 79, 81, 85, 89, 91, 95, 99]
    assert caps[0] == {"boss": "Route 104 Aqua Grunt", "trainer_name": "Team Aqua Grunt Petalburg Woods",
                       "location": "Route 104", "battle_order": 11, "cap": 12}
    assert caps[-1]["battle_order"] == 436
