"""Populate alternate-form Pokemon (Alolan, Mega, Gmax, etc.) as separate
entities in the ``all_pokemon`` table.

PokeAPI assigns unique IDs (10001+) to alternate forms.  This script fetches
IDs in a configurable range and inserts each as its own ``AllPokemon`` row so
they can be referenced, encountered, and added to teams independently of the
base species.

Usage (standalone):
    cd src/backend
    python populate_forms_as_pokemon.py            # default range 10001-10325
    python populate_forms_as_pokemon.py 10100 10325  # custom range

"""

from __future__ import annotations

import sys
import time
import requests
from datetime import datetime
from sqlalchemy.orm import Session
from db import models, database
import utils


# PokeAPI stat name -> our column suffix
_STAT_MAP = {
    "hp": "hp",
    "attack": "attack",
    "defense": "defense",
    "special-attack": "special_attack",
    "special-defense": "special_defense",
    "speed": "speed",
}

_ROMAN_MAP = {"i": 1, "ii": 2, "iii": 3, "iv": 4, "v": 5, "vi": 6, "vii": 7, "viii": 8, "ix": 9}


def _roman_to_int(roman: str) -> int:
    return _ROMAN_MAP.get(roman.lower(), 0)


def _get_past_types(pokemon: dict) -> dict | None:
    types = []
    generation = None
    for entry in pokemon.get("past_types", []):
        generation = entry["generation"]["url"].split("/")[-2]
        for slot in entry["types"]:
            types.append(slot["type"]["name"])
    if not types:
        return {}
    return {"generation": generation, "past_types": types}


def _get_past_stats(pokemon: dict) -> list | None:
    raw = pokemon.get("past_stats", [])
    if not raw:
        return None
    result = []
    for entry in raw:
        gen_name = entry["generation"]["name"]
        gen_num = _roman_to_int(gen_name.split("-")[-1])
        stats = {}
        for s in entry["stats"]:
            api_name = s["stat"]["name"]
            normalized = _STAT_MAP.get(api_name, api_name.replace("-", "_"))
            stats[normalized] = s["base_stat"]
        result.append({"generation": gen_num, "stats": stats})
    return result if result else None


def fetch_and_insert_form(index: int, db: Session) -> str | None:
    """Fetch a single form from PokeAPI and insert into all_pokemon.

    Returns the form name on success, None on skip/failure.
    """
    resp = requests.get(f"https://pokeapi.co/api/v2/pokemon/{index}", timeout=15)

    if resp.status_code == 404:
        return None
    if resp.status_code != 200:
        print(f"  [{index}] HTTP {resp.status_code}, skipping")
        return None

    data = resp.json()
    poke_id = data["id"]
    name = data["name"]  # e.g. "raichu-alola"

    # Skip if already exists
    existing = db.query(models.AllPokemon).filter(models.AllPokemon.poke_id == poke_id).first()
    if existing:
        print(f"  [{index}] {name} already exists, skipping")
        return None

    forms = [f["name"] for f in data["forms"]]
    types = [t["type"]["name"] for t in data["types"]]
    past_types = _get_past_types(data)
    abilities = [a["ability"]["name"] for a in data["abilities"]]
    weight = data["weight"]

    stats = {s["stat"]["name"]: s["base_stat"] for s in data["stats"]}
    base_hp = stats.get("hp", 0)
    base_attack = stats.get("attack", 0)
    base_defense = stats.get("defense", 0)
    base_special_attack = stats.get("special-attack", 0)
    base_special_defense = stats.get("special-defense", 0)
    base_speed = stats.get("speed", 0)

    past_base_stats = _get_past_stats(data)

    # Download sprite
    sprite_url = data["sprites"]["front_default"]
    if sprite_url:
        try:
            utils.convert_image_to_webp(sprite_url, name)
        except Exception as e:
            print(f"  [{index}] Sprite error for {name}: {e}")
    else:
        print(f"  [{index}] No sprite for {name}")

    pokemon = models.AllPokemon(
        id=poke_id,
        poke_id=poke_id,
        name=name,
        forms=forms,
        types=types,
        past_types=past_types,
        abilities=abilities,
        weight=weight,
        base_hp=base_hp,
        base_attack=base_attack,
        base_defense=base_defense,
        base_special_attack=base_special_attack,
        base_special_defense=base_special_defense,
        base_speed=base_speed,
        evolution_data=[],
        past_base_stats=past_base_stats,
        created_at=datetime.now(),
    )
    db.add(pokemon)
    return name


def populate_range(start: int, end: int, db: Session) -> dict:
    """Populate all forms in [start, end] inclusive."""
    inserted = 0
    skipped = 0
    failed = 0

    for index in range(start, end + 1):
        try:
            result = fetch_and_insert_form(index, db)
            if result:
                inserted += 1
                print(f"  [{index}] Inserted {result}")
            else:
                skipped += 1
        except Exception as e:
            print(f"  [{index}] Error: {e}")
            failed += 1

        # Commit every 25 to avoid huge transactions
        if inserted > 0 and inserted % 25 == 0:
            db.commit()
            print(f"  -- Committed {inserted} so far --")

        # Be polite to PokeAPI
        time.sleep(0.2)

    db.commit()
    return {"inserted": inserted, "skipped": skipped, "failed": failed}


# Standalone CLI

if __name__ == "__main__":
    start = int(sys.argv[1]) if len(sys.argv) > 1 else 10001
    end = int(sys.argv[2]) if len(sys.argv) > 2 else 10325

    models.Base.metadata.create_all(bind=database.engine)
    db = database.SessionLocal()
    try:
        print(f"Populating alternate forms {start}-{end}...")
        result = populate_range(start, end, db)
        print(f"\nDone: {result}")
    finally:
        db.close()
