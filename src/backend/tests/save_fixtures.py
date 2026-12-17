"""Where the real save fixtures live, and how tests find them.

Real saves are never committed. By default they live in ``pokemon-saves/``
at the repo root (``pokemon-saves/gen3/gen3_emerald_save.sav``). Set
``POKESAVE_FIXTURES_DIR`` to use another folder, for example from a git
worktree that has no copy of its own.

Set ``POKESAVE_REQUIRE_FIXTURES=1`` to turn "fixture or PKHeX missing" skips
into failures on machines that are meant to run the full suite.
"""
from __future__ import annotations

import os
import re
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
SAVES_DIR = Path(os.environ.get("POKESAVE_FIXTURES_DIR") or REPO_ROOT / "pokemon-saves")

SAVE_SUFFIXES = {".sav", ".dsv", ".srm", ".dat", ".bin", ""}


def require_fixtures() -> bool:
    return os.environ.get("POKESAVE_REQUIRE_FIXTURES") == "1"


def fixture_path(name: str) -> Path:
    """Resolve ``gen3_emerald_save.sav`` to ``<SAVES_DIR>/gen3/gen3_emerald_save.sav``.

    A name that already contains a folder (``gen3/x.sav``) is used as-is.
    """
    if "/" in name or "\\" in name:
        return SAVES_DIR / name
    m = re.match(r"(gen\d)_", name)
    if m:
        return SAVES_DIR / m.group(1) / name
    return SAVES_DIR / name


def all_fixture_saves() -> list[Path]:
    """Every save file under ``<SAVES_DIR>/gen*/``, sorted."""
    if not SAVES_DIR.exists():
        return []
    out = []
    for gen_dir in sorted(SAVES_DIR.glob("gen*")):
        if not gen_dir.is_dir():
            continue
        for p in sorted(gen_dir.iterdir()):
            if p.is_file() and p.suffix.lower() in SAVE_SUFFIXES:
                out.append(p)
    return out
