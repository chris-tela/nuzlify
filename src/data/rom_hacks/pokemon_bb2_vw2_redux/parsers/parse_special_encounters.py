"""Parse giftPokemon.md and legendary.md into special encounter rows."""
from __future__ import annotations

import os
import re

from redux_common import (
    BOTH_SLUGS,
    LOCATIONS_DIR,
    dump_json,
    normalize_location,
    read_wiki,
    species_display_name,
    species_to_slug,
)

LINK_RE = re.compile(r"\[([A-Za-z0-9♀♂'.\- ]+)\]")
LEVEL_RE = re.compile(r"Level\s*\|\s*(\d+)", re.I)
LOCATION_RE = re.compile(r"Location\s*\|\s*([^|]+)", re.I)


GIFT_LOCATION_HINTS = {
    "aspertia": "aspertia city",
    "floccesy town": "floccesy town",
    "floccesy ranch": "floccesy ranch",
    "virbank": "virbank city",
    "castelia": "castelia city",
    "relic castle": "relic castle",
    "anville": "anville town",
    "driftveil": "driftveil city",
    "safehouse": "plasma safehouse",
    "season research": "undella town",
    "route 5": "route 5",
    "relic passage": "relic passage",
    "village bridge": "village bridge",
    "shopping mall": "route 9",
}


def _first_location(text: str) -> str:
    m = LOCATION_RE.search(text)
    if m:
        loc = normalize_location(m.group(1).split("  ")[0])
        if loc:
            return loc
    lower = text.lower()
    for needle, loc in GIFT_LOCATION_HINTS.items():
        if needle in lower:
            return loc
    return ""


def _level(text: str) -> int:
    m = LEVEL_RE.search(text)
    if m:
        return int(m.group(1))
    m = re.search(r"Level:\s*(\d+)", text, re.I)
    return int(m.group(1)) if m else 0


def parse_gift_sections(markdown: str) -> list[dict]:
    parts = re.split(r"^###\s+", markdown, flags=re.M)
    rows: list[dict] = []
    for part in parts[1:]:
        title, _, body = part.partition("\n")
        title = title.strip()
        method = "gift"
        if "special encounter" in title.lower() or re.search(r"^##\s+Special Encounters", markdown, re.M):
            if "Special Encounters" in markdown.split(part)[0][-80:] if False else False:
                method = "static"
        blob = title + "\n" + body
        loc = _first_location(blob)
        level = _level(blob)
        if "special encounter" in markdown[markdown.find(title)-80:markdown.find(title)].lower():
            method = "static"
        names = []
        for n in LINK_RE.findall(blob):
            if n.lower() in {"snivy", "tepig", "oshawott", "pansage", "pansear", "panpour",
                             "bulbasaur", "charmander", "squirtle", "chikorita", "cyndaquil",
                             "totodile", "treecko", "torchic", "mudkip", "turtwig", "chimchar",
                             "piplup"} or species_to_slug(n):
                slug = species_to_slug(n)
                if slug and slug not in {species_to_slug(x) for x in names}:
                    names.append(n)
        # Prefer names that appear in the Pokémon table row
        poke_line = None
        for line in body.splitlines():
            if line.lower().startswith("pokémon") or line.lower().startswith("pokemon"):
                poke_line = line
                break
        chosen = LINK_RE.findall(poke_line) if poke_line else names[:12]
        if "Special Encounters" in title or title.strip() in {"Stantler", "Volcarona.", "Lapras.", "Rotom."}:
            method = "static"
        note = title.rstrip(".").strip()
        for raw in chosen:
            slug = species_to_slug(raw)
            if not slug:
                continue
            rows.append({
                "pokemon_name": species_display_name(raw),
                "slug": slug,
                "category": "Gift" if method == "gift" else "Static",
                "method": method,
                "location": loc,
                "location_raw": loc,
                "level": level,
                "note": note,
                "game_names": list(BOTH_SLUGS),
            })
    return rows


def parse_legendary(markdown: str) -> list[dict]:
    rows: list[dict] = []
    sections = re.split(r"^##\s+", markdown, flags=re.M)
    for section in sections[1:]:
        title, _, body = section.partition("\n")
        if "general information" in title.lower():
            continue
        loc = ""
        found = re.findall(r"Found[^\n.]*", body)
        if found:
            loc = normalize_location(re.sub(r"^Found\s+(?:at|in|on|around|outside|within|roaming)?\s*", "", found[0], flags=re.I))
        names = LINK_RE.findall(title)
        if not names:
            names = [n for n in LINK_RE.findall(body) if not re.fullmatch(r"\d+", n)]
        seen = set()
        for raw in names:
            slug = species_to_slug(raw)
            if not slug or slug in seen:
                continue
            if slug in {"pokemon", "unova"} or re.fullmatch(r"\d+", slug):
                continue
            seen.add(slug)
            rows.append({
                "pokemon_name": species_display_name(raw),
                "slug": slug,
                "category": "Legendary",
                "method": "static",
                "location": loc,
                "location_raw": loc,
                "level": 0,
                "note": title.strip(),
                "game_names": list(BOTH_SLUGS),
            })
    return rows


def main() -> None:
    # The gift file also has a Special Encounters heading; those are statics.
    gift_text = read_wiki("giftPokemon.md")
    special_idx = gift_text.lower().find("## special encounters")
    pre, post = gift_text[:special_idx], gift_text[special_idx:]
    gifts = parse_gift_sections(pre)
    statics = parse_gift_sections(post)
    for s in statics:
        s["method"] = "static"
        s["category"] = "Static"
    legs = parse_legendary(read_wiki("legendary.md"))
    encounters = gifts + statics + legs
    dump_json(os.path.join(LOCATIONS_DIR, "special_encounters.json"), {
        "game": "blaze-black-2-redux / volt-white-2-redux",
        "source": "wiki giftPokemon.md + legendary.md",
        "encounters": encounters,
    })
    print(f"wrote {len(encounters)} specials (gifts={len(gifts)} statics={len(statics)} legendaries={len(legs)})")


if __name__ == "__main__":
    main()
