"""Shared helpers for the Sacred Gold / Storm Silver parsers.

``source/overrides.js`` is Dynamic Dex's dump of the ROM: ``var overrides = {...};``
with ``poks``, ``encs`` and ``moves``. It is Sacred Gold, Complete version.
"""
from __future__ import annotations

import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

HACK_DIR = Path(__file__).resolve().parents[1]
META = json.loads((HACK_DIR / "meta.json").read_text(encoding="utf-8"))
SOURCE_DIR = HACK_DIR / "source"
SG, SS = META["slugs"]
BOTH = f"{SG} / {SS}"
REGION = META["region_name"]

# Dex names whose PokeAPI slug isn't just the name in kebab-case.
SPECIAL_SLUGS = {
    "deoxys": "deoxys-normal", "giratina": "giratina-altered", "shaymin": "shaymin-land",
    "wormadam": "wormadam-plant",
}
# Gen 4 cut these names to fit; the app uses the modern spelling.
ABILITY_ALIASES = {"Compoundeyes": "Compound Eyes", "Lightningrod": "Lightning Rod"}


def write_json(rel: str, data: dict) -> None:
    path = HACK_DIR / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {rel}")


def slugify(name: str) -> str:
    text = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii").lower()
    return re.sub(r"[^a-z0-9]+", "-", re.sub(r"[.']", "", text)).strip("-")


def species_slug(name: str) -> str:
    slug = slugify(name.replace("♀", "-f").replace("♂", "-m"))
    return SPECIAL_SLUGS.get(slug, slug)


def ability_name(name: str | None) -> str | None:
    return None if name in (None, "", "-", "None") else ABILITY_ALIASES.get(name, name)


def parse_overrides(text: str) -> dict:
    """The object in "var overrides = {...};". It is plain JSON, so nothing is run."""
    return json.JSONDecoder().raw_decode(text[text.index("{"):])[0]


@lru_cache(maxsize=1)
def dex() -> dict:
    path = SOURCE_DIR / "overrides.js"
    if not path.is_file():
        raise SystemExit(f"missing {path}: see README.md for the download links")
    return parse_overrides(path.read_text(encoding="utf-8"))
