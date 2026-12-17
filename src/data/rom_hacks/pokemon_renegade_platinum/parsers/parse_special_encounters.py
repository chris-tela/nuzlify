"""Parse Drayano's Special Events pastebin into gift/static rows."""
from __future__ import annotations

import json
import os
import re
import urllib.request

from rp_common import (
    GAME_SLUG,
    LOCATIONS_DIR,
    SOURCE_DIR,
    normalize_location,
    species_display_name,
    species_to_slug,
)

# Fold building-level gift spots into the walkthrough city/town so the
# route list is not an empty "No encounters found" card.
LOCATION_PARENTS = {
    "jubilife city pokemon center": "jubilife city",
    "jubilife city trainer school": "jubilife city",
    "oreburgh city pokemon center": "oreburgh city",
    "floaroma town pokemon center": "floaroma town",
    "eterna galactic building": "eterna city",
}

# Pastebin locations that name a dungeon, not a floor. Put the encounter on
# the floor the notes describe so the parent card is not a post-game legendary.
LOCATION_FLOORS = {
    "oreburgh gate": "oreburgh gate b1f",  # basement / surf portal
    "victory road": "victory road 1f back 3",  # last big area
}

SPECIAL_URL = "https://pastebin.com/raw/aMyMVxBZ"
SPECIAL_CACHE = os.path.join(SOURCE_DIR, "special_events.txt")

DEX_HEADER = re.compile(r"^#(\d+)\s+(.+)$")
MULTI_DEX = re.compile(r"#(\d+)\s+([^,#]+)")
SECTION = re.compile(r"^=+\s*$")


def load_special_text() -> str:
    if os.path.exists(SPECIAL_CACHE):
        with open(SPECIAL_CACHE, encoding="utf-8") as f:
            return f.read()
    os.makedirs(SOURCE_DIR, exist_ok=True)
    req = urllib.request.Request(SPECIAL_URL, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        text = resp.read().decode("utf-8")
    with open(SPECIAL_CACHE, "w", encoding="utf-8") as f:
        f.write(text)
    return text


def _method_for_section(section: str) -> str:
    s = section.lower()
    if "gift" in s:
        return "gift"
    if "legendary" in s or "special encounter" in s:
        return "static"
    return "static"


def parse_special_text(text: str) -> list[dict]:
    lines = [ln.rstrip() for ln in text.splitlines()]
    section = ""
    rows: list[dict] = []
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if line and set(line) <= {"="}:
            # Section title is the previous non-empty line.
            i += 1
            continue
        if line in {"Gift Pokémon", "Gift Pokemon", "Special Encounters", "Legendary Encounters"}:
            section = line
            i += 1
            continue
        names: list[str] = []
        if line.startswith("#") and "Location:" not in line:
            names = [m.group(2).strip() for m in MULTI_DEX.finditer(line)]
            if not names:
                m = DEX_HEADER.match(line)
                if m:
                    names = [m.group(2).strip()]
        elif "egg" in line.lower() and "gift" in line.lower():
            names = []  # filled from the following list line
        if not names and not ("egg" in line.lower() and "gift" in line.lower()):
            i += 1
            continue
        location = ""
        level = 0
        notes = []
        j = i + 1
        while j < len(lines):
            body = lines[j].strip()
            if not body or body.startswith("---") or body.startswith("--"):
                j += 1
                continue
            if body.startswith("#") and "Location:" not in body:
                break
            if body in {"Gift Pokémon", "Gift Pokemon", "Special Encounters", "Legendary Encounters"}:
                break
            if body.startswith("Location:"):
                loc = body.split(":", 1)[1].strip()
                if loc.upper() != "N/A":
                    # First clause before a slash is the primary map.
                    location = normalize_location(loc.split("/")[0])
                    location = LOCATION_PARENTS.get(location, location)
                    location = LOCATION_FLOORS.get(location, location)
            elif body.startswith("Level:"):
                raw = body.split(":", 1)[1].strip()
                m = re.search(r"\d+", raw)
                level = int(m.group()) if m else 0
            elif body.startswith("-"):
                notes.append(body.lstrip("- ").strip())
            elif not names:
                # Baby egg list is a comma-separated species line.
                maybe = [species_to_slug(p.strip()) for p in body.split(",") if p.strip()]
                if sum(1 for x in maybe if x) >= 3:
                    names = [p.strip() for p in body.split(",") if species_to_slug(p.strip())]
            j += 1
        method = _method_for_section(section)
        note = notes[0] if notes else section
        for name in names:
            slug = species_to_slug(name)
            if not slug:
                continue
            rows.append({
                "pokemon_name": species_display_name(name),
                "slug": slug,
                "category": "Gift" if method == "gift" else "Static",
                "method": method,
                "location": location,
                "location_raw": location,
                "level": level,
                "note": note,
            })
        i = j
    return rows


def write_output(rows: list[dict]) -> None:
    os.makedirs(LOCATIONS_DIR, exist_ok=True)
    with open(os.path.join(LOCATIONS_DIR, "special_encounters.json"), "w", encoding="utf-8") as f:
        json.dump({
            "game": GAME_SLUG,
            "source": SPECIAL_URL,
            "encounters": rows,
        }, f, indent=1)
        f.write("\n")
    print(f"wrote {len(rows)} special encounters")


def main() -> None:
    rows = parse_special_text(load_special_text())
    write_output(rows)


if __name__ == "__main__":
    main()
