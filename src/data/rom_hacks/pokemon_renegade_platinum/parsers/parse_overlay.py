"""Build the Complete-mode species overlay from the sheet DEX tab.

A row is emitted only when COM typing, BST, or abilities differ from CLA.
Canon Fairy (CLA already Fairy) is therefore excluded, matching the handoff.
"""
from __future__ import annotations

import json
import os
import re
import sys

from rp_common import SPECIES_DIR, clean_label, species_to_slug

DEX_HEADER = re.compile(r"^#(\d+)\s+(.+)$")
STAT_KEYS = ("base_hp", "base_attack", "base_defense", "base_special_attack",
             "base_special_defense", "base_speed")

# Complete-only custom types from Drayano's Type Changes pastebin.
# Canon Fairy (Clefable, Jigglypuff, ...) is both patches and must not overlay.
COMPLETE_TYPE_DEX = {
    6, 38, 55, 83, 154, 160, 164, 181, 200, 254, 284, 313, 314, 328, 329, 330,
    333, 334, 336, 350, 362, 370, 405, 428, 429, 466, 480, 481, 482,
}


def _type_pair(row, type_cols=(4, 8)) -> list[str]:
    # DEX stores type names in cols E/I (1-indexed 5/9) on data_only sheets;
    # callers pass 0-indexed values.
    out = []
    for col in type_cols:
        if col >= len(row):
            continue
        val = clean_label(row[col]).lower()
        if val and val not in {"-", "none"}:
            out.append(val)
    return out


def _num(val) -> int:
    text = re.sub(r"[^0-9.-]", "", clean_label(val))
    if not text or text in {".", "-", "-."}:
        return 0
    try:
        return int(float(text))
    except ValueError:
        return 0


def _stats(row) -> dict[str, int]:
    # cols: C=hp, D=atk, F=def, G=spa, H=spd, J=spe (1-indexed 3,4,6,7,8,10)
    idxs = (2, 3, 5, 6, 7, 9)
    return {key: _num(row[idx] if idx < len(row) else None) for key, idx in zip(STAT_KEYS, idxs)}


def _abilities(row) -> list[str]:
    # CLA/COM abilities: col D (3) and col H (7)
    names = []
    for idx in (3, 7):
        if idx >= len(row):
            continue
        label = clean_label(row[idx])
        if not label or label == "-":
            continue
        names.append(label.lower().replace(" ", "-"))
    return names


def overlay_delta(dex: int, slug: str, cla: dict, com: dict) -> dict | None:
    delta: dict = {"dex": dex, "slug": slug, "poke_id": dex}
    changed = False
    if com.get("types") and com["types"] != cla.get("types") and dex in COMPLETE_TYPE_DEX:
        delta["types"] = com["types"]
        changed = True
    if com.get("abilities") and com["abilities"] != cla.get("abilities"):
        delta["abilities"] = com["abilities"]
        changed = True
    for key in STAT_KEYS:
        if com.get(key) and com[key] != cla.get(key):
            delta[key] = com[key]
            changed = True
    return delta if changed else None


def parse_dex_rows(rows: list[tuple]) -> list[dict]:
    """rows is a sequence of (values,) 0-indexed cell tuples for columns A-L."""
    overlays = []
    i = 0
    while i < len(rows):
        b = rows[i][1] if len(rows[i]) > 1 else None
        m = DEX_HEADER.match(clean_label(b)) if b else None
        if not m:
            i += 1
            continue
        dex = int(m.group(1))
        slug = species_to_slug(m.group(2))
        # Look ahead ~20 rows for CLA/COM typing, stats, abilities.
        cla: dict = {}
        com: dict = {}
        window = rows[i:i + 25]
        for wr in window:
            label = clean_label(wr[1] if len(wr) > 1 else None).upper()
            if label == "CLA":
                types = _type_pair(wr, (4, 8))
                if types:
                    cla["types"] = types
                stats = _stats(wr)
                if any(stats.values()):
                    cla.update(stats)
                abs_ = _abilities(wr)
                if abs_:
                    cla["abilities"] = abs_
            elif label == "COM":
                types = _type_pair(wr, (4, 8))
                if types:
                    com["types"] = types
                stats = _stats(wr)
                if any(stats.values()):
                    com.update(stats)
                abs_ = _abilities(wr)
                if abs_:
                    com["abilities"] = abs_
        if slug:
            delta = overlay_delta(dex, slug, cla, com)
            if delta:
                overlays.append(delta)
        i += 1
    return overlays


def parse_dex_sheet(xlsx_path: str) -> list[dict]:
    import openpyxl
    wb = openpyxl.load_workbook(xlsx_path, read_only=True, data_only=True)
    ws = wb["DEX"]
    rows = []
    for row in ws.iter_rows(min_col=1, max_col=12, values_only=True):
        rows.append(row)
    wb.close()
    return parse_dex_rows(rows)


def write_output(overlays: list[dict]) -> None:
    os.makedirs(SPECIES_DIR, exist_ok=True)
    path = os.path.join(SPECIES_DIR, "complete_overlay.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump({
            "game": "renegade-platinum",
            "variant": "complete",
            "notes": "COM-CLA deltas only. Canon Fairy is both patches and is omitted.",
            "pokemon": overlays,
        }, f, indent=2)
        f.write("\n")
    print(f"wrote {len(overlays)} overlay species")


def main() -> None:
    xlsx = os.environ.get(
        "RENPLAT_XLSX",
        os.path.join(os.path.expanduser("~"), ".grok", "tmp-renplat", "renplat.xlsx"),
    )
    if not os.path.exists(xlsx):
        sys.exit(f"xlsx not found: {xlsx}")
    overlays = parse_dex_sheet(xlsx)
    write_output(overlays)


if __name__ == "__main__":
    main()
