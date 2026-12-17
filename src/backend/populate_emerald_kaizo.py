"""Load the Pokemon Emerald Kaizo dataset into the local database.

Reads JSON from ``src/data/rom_hacks/pokemon_emerald_kaizo`` and writes the
same tables mainline games use: one ``generation`` and ``version`` row,
``route`` rows for every location with encounters, ``trainer`` rows with
computed stats, and 8 ``gym`` rows linked to their leader.

Missing natures and IVs stay null — the mastersheet leaves those blank when
the dump does not have them. Do not fill Hardy or 0 IVs.

Re-runnable: every Emerald Kaizo row (and nothing else) is deleted first.

Usage (from src/backend):
    python populate_emerald_kaizo.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.orm import Session

from db.database import SessionLocal
from db.models import Generation, Gym, Route, Trainer, Version
from populate_trainers import _build_pokemon_map, _compute_pokemon_stats
from route_matching import fuzzy_match_route
from trainer_importance import classify_importance, detect_level_outliers

BACKEND_DIR = Path(__file__).resolve().parent
HACK_DIR = BACKEND_DIR.parent / "data" / "rom_hacks" / "pokemon_emerald_kaizo"


def _load(rel: str) -> dict:
    with open(HACK_DIR / rel, encoding="utf-8") as f:
        return json.load(f)


def _title(name: str) -> str:
    return " ".join(w[:1].upper() + w[1:] for w in name.split())


def clear_existing(db: Session, meta: dict) -> None:
    slug = meta["slug"]
    n_gyms = db.query(Gym).filter(Gym.game_name == slug).delete(synchronize_session=False)
    n_trainers = db.query(Trainer).filter(Trainer.game_names == [slug]).delete(synchronize_session=False)
    n_routes = db.query(Route).filter(Route.version_id == meta["version_id"]).delete(synchronize_session=False)
    db.query(Version).filter(Version.version_name == slug).delete(synchronize_session=False)
    db.commit()
    still_used = db.query(Version).filter(Version.generation_id == meta["generation_id"]).count()
    if still_used == 0:
        db.query(Generation).filter(Generation.generation_id == meta["generation_id"]).delete(synchronize_session=False)
        db.commit()
    print(f"cleared existing rows: routes={n_routes} trainers={n_trainers} gyms={n_gyms}")


def insert_generation_and_version(db: Session, meta: dict, locations: list[dict], pokemon_pool: list[str]) -> None:
    towns = [_title(l["name"]) for l in locations if l["category"] == "town"]
    # Deduplicate while keeping walkthrough order (revisits stay in locations_ordered).
    ordered = []
    seen = set()
    for loc in locations:
        if loc["name"] not in seen:
            seen.add(loc["name"])
            ordered.append(loc["name"])
        else:
            ordered.append(loc["name"])
    db.add(Generation(
        generation_id=meta["generation_id"],
        pokemon=meta["starters"],
        region_id=meta["region_id"],
        region_name="hoenn",
        regional_cities=list(dict.fromkeys(towns)),
        version_groups=[meta["slug"]],
    ))
    db.add(Version(
        generation_id=meta["generation_id"],
        version_id=meta["version_id"],
        version_name=meta["slug"],
        region_name="hoenn",
        locations_ordered=ordered,
        pokemon_pool=pokemon_pool,
    ))
    db.commit()
    for table, col in (("generation", "generation_id"), ("version", "version_id")):
        db.execute(text(
            f"SELECT setval(pg_get_serial_sequence('public.{table}', '{col}'), "
            f"GREATEST((SELECT max({col}) FROM public.{table}), 1))"
        ))
    db.commit()


def insert_routes(db: Session, meta: dict, routes: list[dict]) -> int:
    inserted = 0
    for r in routes:
        db.add(Route(
            name=r["name"], version_id=meta["version_id"], region_id=meta["region_id"],
            derives_from=r["derives_from"] or "", data=r["data"],
        ))
        inserted += 1
    db.commit()
    return inserted


def insert_trainers(db: Session, meta: dict, trainers: list[dict], gym_leader_names: set[str]) -> dict[str, int]:
    pokemon_map = _build_pokemon_map(db)
    if not pokemon_map:
        sys.exit("AllPokemon table is empty; populate pokemon first.")
    route_candidates = [
        (r.name, r.id) for r in db.query(Route.name, Route.id).filter(Route.version_id == meta["version_id"]).all()
    ]
    game_names = [meta["slug"]]

    records = []
    unknown_species: set[str] = set()
    for t in trainers:
        pokemon_out = []
        levels = []
        for p in t["pokemon"]:
            entry = {
                "name": p["name"], "level": p["level"], "moves": p["moves"], "ability": p.get("ability"),
                "item": p["item"], "nature": p["nature"], "ivs": p["ivs"], "evs": p["evs"], "index": None,
            }
            lookup = dict(entry, name=p["lookup_name"])
            # Vanilla Emerald engine: Gen 3 types and base stats (no Fairy type).
            computed = _compute_pokemon_stats(lookup, pokemon_map, is_dv=False, generation=3)
            computed["name"] = p["name"]
            if computed["poke_id"] is None:
                unknown_species.add(p["lookup_name"])
            pokemon_out.append(computed)
            levels.append(p["level"])
        avg_level = sum(levels) / len(levels) if levels else 0.0
        route_id = fuzzy_match_route(t["location_key"], route_candidates) if route_candidates else None
        reason, important = classify_importance(
            t["trainer_name"], t["location"], gym_leader_names, game_names=tuple(game_names),
        )
        records.append({
            "source_id": t["id"],
            "generation": meta["generation_id"],
            "game_names": game_names,
            "trainer_name": t["trainer_name"],
            "trainer_image": t["sprite"],
            "location": t["location"],
            "route_id": route_id,
            "is_important": important,
            "importance_reason": reason,
            "starter_filter": t["starter_filter"],
            "battle_order": t["battle_order"],
            "pokemon": pokemon_out,
            "avg_level": avg_level,
            "is_rematch": t.get("is_rematch", False) or t.get("is_post_game", False),
        })

    outliers = detect_level_outliers([
        {"battle_order": r["battle_order"], "avg_level": r["avg_level"]}
        for r in records if not r["is_important"] and not r["is_rematch"]
    ])
    for r in records:
        if r["battle_order"] in outliers and not r["is_important"]:
            r["is_important"] = True
            r["importance_reason"] = "level_outlier"

    ids: dict[str, int] = {}
    for r in records:
        row = Trainer(**{k: v for k, v in r.items() if k not in ("source_id", "avg_level", "is_rematch")})
        db.add(row)
        db.flush()
        ids[r["source_id"]] = row.id
    db.commit()
    if unknown_species:
        print(f"  [WARN] species without an all_pokemon row (no stats): {sorted(unknown_species)}")
    n_imp = sum(1 for r in records if r["is_important"])
    print(f"inserted {len(records)} trainers ({n_imp} important)")
    return ids


def insert_gyms(db: Session, meta: dict, gyms: list[dict], trainer_ids: dict[str, int]) -> None:
    for g in gyms:
        trainer_id = trainer_ids.get(g["leader_trainer_id"])
        if trainer_id is None:
            sys.exit(f"gym {g['gym_number']}: leader {g['leader_trainer_id']} was not inserted")
        leader = db.query(Trainer).filter(Trainer.id == trainer_id).one()
        pokemon = [{"name": p["name"], "id": p.get("poke_id"), "level": p["level"]} for p in leader.pokemon]
        badge = f"data/badges/{g['badge_source']}.webp"
        db.add(Gym(
            game_name=meta["slug"],
            gym_number=g["gym_number"],
            gym_path=badge,
            badge_path=badge,
            location=g["location"],
            trainer_name=g["trainer_name"],
            trainer_image=leader.trainer_image,
            badge_name=g["badge_name"],
            badge_type=g["badge_type"],
            pokemon=pokemon,
            gym_subtype=None,
            difficulty=None,
            trainer_id=trainer_id,
        ))
    db.commit()
    print(f"inserted {len(gyms)} gyms")


def populate(db: Session) -> None:
    meta = _load("meta.json")
    locations = _load("locations/locations_ordered.json")["locations"]
    routes = _load("locations/location_encounters.json")["routes"]
    trainers = _load("trainers/trainers.json")["trainers"]
    gyms = _load("trainers/gyms.json")["gyms"]

    clear_existing(db, meta)

    obtainable = set(meta["starters"])
    obtainable.update(e[0]["name"] for r in routes for e in r["data"])
    pokemon_pool = meta["starters"] + sorted(obtainable - set(meta["starters"]))

    insert_generation_and_version(db, meta, locations, pokemon_pool)
    n_routes = insert_routes(db, meta, routes)
    print(f"inserted {n_routes} routes")

    gym_leader_names = {g["trainer_name"].lower() for g in gyms}
    trainer_ids = insert_trainers(db, meta, trainers, gym_leader_names)
    insert_gyms(db, meta, gyms, trainer_ids)
    print("done")


if __name__ == "__main__":
    session = SessionLocal()
    try:
        populate(session)
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()
