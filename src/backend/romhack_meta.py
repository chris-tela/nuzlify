"""Read every rom hack's meta.json, so a hack registers itself.

Each hack folder under src/data/rom_hacks/ has a public meta.json (format:
src/data/rom_hacks/schema/meta.schema.json). The app reads the hack's starters
and mechanics generation from it, instead of a hand-kept list per hack. The
frontend reads the same files at build time (src/frontend/src/utils/romhackMeta.ts).

Folders whose name starts with "_" (the template) or that have no meta.json are
skipped, as are meta files that don't name a slug.
"""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

HACKS_DIR = Path(__file__).resolve().parent.parent / "data" / "rom_hacks"


def slugs_of(meta: dict) -> list[str]:
    """The game slugs a hack provides: ``slugs`` for two-version hacks, else ``slug``."""
    if meta.get("slugs"):
        return [str(s) for s in meta["slugs"]]
    if meta.get("slug"):
        return [str(meta["slug"])]
    return []


def read_meta(hack_dir: Path) -> dict | None:
    path = hack_dir / "meta.json"
    if not path.is_file():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None


@lru_cache(maxsize=4)
def all_meta(hacks_dir: Path = HACKS_DIR) -> dict[str, dict]:
    """Folder name -> meta.json contents, for every hack folder."""
    out: dict[str, dict] = {}
    if not hacks_dir.is_dir():
        return out
    for folder in sorted(hacks_dir.iterdir()):
        if not folder.is_dir() or folder.name.startswith(("_", ".")):
            continue
        meta = read_meta(folder)
        if meta and slugs_of(meta):
            out[folder.name] = meta
    return out


def by_slug(hacks_dir: Path = HACKS_DIR) -> dict[str, dict]:
    """Game slug -> its hack's meta.json."""
    out: dict[str, dict] = {}
    for meta in all_meta(hacks_dir).values():
        for slug in slugs_of(meta):
            out[slug] = meta
    return out


def folder_for(slug: str, hacks_dir: Path = HACKS_DIR) -> str | None:
    for folder, meta in all_meta(hacks_dir).items():
        if slug in slugs_of(meta):
            return folder
    return None


def species_generations(hacks_dir: Path = HACKS_DIR) -> dict[str, int]:
    """Game slug -> mechanics generation (``species_generation``)."""
    return {
        slug: int(meta["species_generation"])
        for slug, meta in by_slug(hacks_dir).items()
        if isinstance(meta.get("species_generation"), int)
    }


def starters(hacks_dir: Path = HACKS_DIR) -> dict[str, list[str]]:
    """Game slug -> starter slugs, for hacks that list them."""
    return {
        slug: [str(s) for s in meta["starters"]]
        for slug, meta in by_slug(hacks_dir).items()
        if meta.get("starters")
    }


def default_variants(hacks_dir: Path = HACKS_DIR) -> dict[str, str]:
    """Game slug -> default species variant, for hacks with Complete/Classic variants."""
    return {
        slug: str(meta.get("default_variant") or meta["variants"][0])
        for slug, meta in by_slug(hacks_dir).items()
        if meta.get("variants")
    }


def overlay_files(hacks_dir: Path = HACKS_DIR) -> dict[str, Path]:
    """Game slug -> species/complete_overlay.json, for hacks with a Complete variant."""
    out: dict[str, Path] = {}
    for folder, meta in all_meta(hacks_dir).items():
        if "complete" not in (meta.get("variants") or []):
            continue
        for slug in slugs_of(meta):
            out[slug] = hacks_dir / folder / "species" / "complete_overlay.json"
    return out
