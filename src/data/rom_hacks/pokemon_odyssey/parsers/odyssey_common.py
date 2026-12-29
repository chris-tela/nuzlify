"""Shared helpers for the Pokémon Odyssey parsers: workbook access, names and levels.

The developer's workbooks (links in meta.json) are Google Sheets laid out for
people, so the parsers read blocks of cells instead of tables. Three quirks are
handled here:

* Sheets turned level ranges such as "2-4" into dates (2 April), so a date cell
  is read back as day-month.
* A star marks an Etrian Variant ("Rattata ⭐"); "(⭐)" only means the Pokémon
  evolves into one.
* Type and category of a new move are pictures, so they are recognised by the
  picture's hash.
"""
from __future__ import annotations

import hashlib
import json
import posixpath
import re
import unicodedata
import zipfile
from datetime import datetime
from pathlib import Path
from xml.etree import ElementTree

HACK_DIR = Path(__file__).resolve().parents[1]
META = json.loads((HACK_DIR / "meta.json").read_text(encoding="utf-8"))
SOURCE_DIR = HACK_DIR / "source"
GAME = META["slug"]
REGION = META["region_name"]

# Workbook spelling -> PokeAPI slug, for names that aren't the slug already.
# Some are the hack's own names for an Etrian Variant or a new evolution; they
# use the slot (sprite, evolution line) of the species they replace.
SPECIAL_SLUGS = {
    "nidoran (m)": "nidoran-m",
    "nidoran (f)": "nidoran-f",
    "nidoran m": "nidoran-m",
    "nidoran f": "nidoran-f",
    "nidoran♂": "nidoran-m",
    "nidoran♀": "nidoran-f",
    "ratreecate": "raticate",
    "deoxys": "deoxys-normal",
    "sandy shock": "sandy-shocks",
    "sandyshock": "sandy-shocks",
    "sandy shocks": "sandy-shocks",
    "dudunsparce": "dudunsparce-two-segment",
    # The boss and Pokédex tabs drop the form from these names.
    "grimer": "grimer-alola",
    "muk": "muk-alola",
    "voltorb": "voltorb-hisui",
    "electrode": "electrode-hisui",
}


def write_json(rel: str, data: dict) -> None:
    path = HACK_DIR / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {rel}")


def load_workbook(name: str):
    import openpyxl

    path = SOURCE_DIR / name
    if not path.is_file():
        raise SystemExit(f"missing {path}: see README.md for the download links")
    return openpyxl.load_workbook(path, data_only=True)


def clean(value) -> str:
    """A cell as one line of text ("" for an empty cell)."""
    return re.sub(r"\s+", " ", str(value)).strip() if value is not None else ""


def is_variant(name: str) -> bool:
    """True for an Etrian Variant: a bare star, not the "(⭐)" of a future one."""
    return "⭐" in re.sub(r"\(\s*⭐\s*\)", "", name)


def bare_name(name: str) -> str:
    """The name without star markers: "Farfetch'd (Galar)⭐" -> "Farfetch'd (Galar)"."""
    return clean(re.sub(r"\(\s*⭐\s*\)|⭐", "", name))


def slug_for(name: str) -> str:
    """PokeAPI slug of a workbook name."""
    text = bare_name(name).lower().replace("’", "'")
    if text in SPECIAL_SLUGS:
        return SPECIAL_SLUGS[text]
    text = re.sub(r"\(b\.b\.?\)", "battle bond", text)
    text = unicodedata.normalize("NFD", text)
    text = "".join(c for c in text if not unicodedata.combining(c))
    text = text.replace("'", "").replace(".", "")
    return re.sub(r"[^a-z0-9]+", "-", text).strip("-")


def parse_levels(value) -> tuple[int, int] | None:
    """(min, max) of a level cell, or None when the sheet gives none ("???")."""
    if isinstance(value, datetime):  # "2-4" that Sheets stored as 2 April
        low, high = value.day, value.month
        return (low, high) if low <= high else (high, low)
    if isinstance(value, (int, float)):
        return int(value), int(value)
    numbers = [int(n) for n in re.findall(r"\d+", clean(value))]
    if not numbers:
        return None
    return min(numbers), max(numbers)


def sheet_images(name: str, sheet: str) -> dict[tuple[int, int], str]:
    """(row, column) -> MD5 of the picture anchored there, both counted from 1."""
    rel_id = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
    out: dict[tuple[int, int], str] = {}
    with zipfile.ZipFile(SOURCE_DIR / name) as z:
        def targets(path: str) -> dict[str, str]:
            return {e.get("Id"): posixpath.basename(e.get("Target"))
                    for e in ElementTree.fromstring(z.read(path))}

        book = ElementTree.fromstring(z.read("xl/workbook.xml"))
        rid = next(e.get(rel_id + "id") for e in book.iter()
                   if e.tag.endswith("}sheet") and e.get("name") == sheet)
        sheet_file = targets("xl/_rels/workbook.xml.rels")[rid]
        drawing = next(t for t in targets(f"xl/worksheets/_rels/{sheet_file}.rels").values()
                       if t.startswith("drawing"))
        media = targets(f"xl/drawings/_rels/{drawing}.rels")
        for anchor in ElementTree.fromstring(z.read(f"xl/drawings/{drawing}")):
            start = next((e for e in anchor if e.tag.endswith("}from")), None)
            blip = next((e for e in anchor.iter() if e.tag.endswith("}blip")), None)
            if start is None or blip is None:
                continue
            at = {e.tag.rsplit("}", 1)[1]: int(e.text) for e in start}
            picture = z.read("xl/media/" + media[blip.get(rel_id + "embed")])
            out[at["row"] + 1, at["col"] + 1] = hashlib.md5(picture).hexdigest()
    return out
