"""Load Blaze Black 2 / Volt White 2 Redux into the local database.

Two Version rows share one Generation. Trainers are stored once with both
game_names (or one, for exclusives). Easy teams are derived from Normal plus
the page level shift — they are not a third wiki dump.

Usage (from src/backend):
    python populate_bb2_vw2_redux.py
"""
from __future__ import annotations

import json
import sys
from copy import deepcopy
from pathlib import Path

from sqlalchemy import or_, text
from sqlalchemy.orm import Session

from db.database import SessionLocal
from db.models import Generation, Gym, Route, Trainer, Version
from populate_trainers import _build_pokemon_map, _compute_pokemon_stats
from romhack_species import overlay_row, patched_pokemon
from route_matching import fuzzy_match_route
from trainer_importance import classify_importance, detect_level_outliers

BACKEND_DIR = Path(__file__).resolve().parent
HACK_DIR = BACKEND_DIR.parent / "data" / "rom_hacks" / "pokemon_bb2_vw2_redux"


def _load(rel: str) -> dict:
    with open(HACK_DIR / rel, encoding="utf-8") as f:
        return json.load(f)


def _title(name: str) -> str:
    return " ".join(w[:1].upper() + w[1:] for w in name.split())


def expand_difficulties(trainers: list[dict]) -> list[dict]:
    """Materialize Easy (and Challenge-when-same-team) from Normal + shifts."""
    out: list[dict] = []
    for t in trainers:
        out.append(t)
        easy_shift = int(t.get("level_shift_easy") or 0)
        chal_shift = int(t.get("level_shift_challenge") or 0)
        if t.get("difficulty") == "normal":
            easy = deepcopy(t)
            easy["id"] = f"{t['id']}_easy"
            easy["difficulty"] = "easy"
            if easy_shift:
                for p in easy["pokemon"]:
                    p["level"] = max(1, int(p["level"]) + easy_shift)
            out.append(easy)
            if not t.get("has_unique_challenge"):
                chal = deepcopy(t)
                chal["id"] = f"{t['id']}_challenge"
                chal["difficulty"] = "challenge"
                if chal_shift:
                    for p in chal["pokemon"]:
                        p["level"] = max(1, int(p["level"]) + chal_shift)
                out.append(chal)
    return out


def filter_route_data(data: list, slug: str) -> list:
    kept = []
    for row in data:
        game = row[3].get("game_name") if len(row) > 3 else None
        if game in (None, slug) or game == "blaze-black-2-redux / volt-white-2-redux":
            cloned = deepcopy(row)
            cloned[3] = {"game_name": slug}
            kept.append(cloned)
    return kept


def clear_existing(db: Session, meta: dict) -> None:
    slugs = meta["slugs"]
    n_gyms = db.query(Gym).filter(Gym.game_name.in_(slugs)).delete(synchronize_session=False)
    n_trainers = db.query(Trainer).filter(
        or_(*[Trainer.game_names.any(slug) for slug in slugs])
    ).delete(synchronize_session=False)
    n_routes = db.query(Route).filter(Route.version_id.in_([meta["version_id_bb2"], meta["version_id_vw2"]])).delete(
        synchronize_session=False
    )
    db.query(Version).filter(Version.version_name.in_(slugs)).delete(synchronize_session=False)
    db.query(Generation).filter(Generation.generation_id == meta["generation_id"]).delete(synchronize_session=False)
    db.commit()
    print(f"cleared existing rows: routes={n_routes} trainers={n_trainers} gyms={n_gyms}")


def build_special_rows(specials: list[dict], slug: str) -> dict[str, list]:
    by_route: dict[str, dict[str, dict]] = {}
    for e in specials:
        games = e.get("game_names") or [slug]
        if slug not in games:
            continue
        if not e["location"]:
            continue
        bucket = by_route.setdefault(e["location"], {})
        key = f"{e['slug']}|{e['method']}"
        entry = bucket.setdefault(key, {
            "slug": e["slug"], "method": e["method"], "min": e["level"] or 1, "max": e["level"] or 1,
            "note": e.get("note"),
        })
        lvl = e["level"] or entry["min"]
        entry["min"] = min(entry["min"], lvl)
        entry["max"] = max(entry["max"], lvl)
    rows: dict[str, list] = {}
    for route, entries in by_route.items():
        rows[route] = [
            [
                {"name": x["slug"]},
                {"min_level": x["min"]},
                {"max_level": x["max"]},
                {"game_name": slug},
                {"region_name": "unova"},
                [{"method": x["method"], "rates": {"default": 100}, "special": False, "special_condition": None}],
            ]
            for x in entries.values()
        ]
    return rows


def merge_route_data(wild: list, special: list) -> list:
    by_name = {row[0]["name"]: row for row in wild}
    out = list(wild)
    for row in special:
        existing = by_name.get(row[0]["name"])
        if existing is None:
            out.append(row)
            by_name[row[0]["name"]] = row
            continue
        existing[1]["min_level"] = min(existing[1]["min_level"], row[1]["min_level"]) if row[1]["min_level"] else existing[1]["min_level"]
        existing[2]["max_level"] = max(existing[2]["max_level"], row[2]["max_level"])
        existing[5].extend(row[5])
    return out


def insert_generation_and_versions(db: Session, meta: dict, locations: list[dict], pokemon_pool: list[str]) -> None:
    towns = [_title(l["name"]) for l in locations if l["category"] == "town"]
    db.add(Generation(
        generation_id=meta["generation_id"],
        pokemon=meta["starters"],
        region_id=meta["region_id"],
        region_name="unova",
        regional_cities=towns,
        version_groups=meta["slugs"],
    ))
    ordered = [l["name"] for l in locations]
    for slug, vid in ((meta["slug_bb2"], meta["version_id_bb2"]), (meta["slug_vw2"], meta["version_id_vw2"])):
        db.add(Version(
            generation_id=meta["generation_id"],
            version_id=vid,
            version_name=slug,
            region_name="unova",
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


def insert_routes(db: Session, meta: dict, routes: list[dict], specials: list[dict]) -> int:
    inserted = 0
    for slug, vid in ((meta["slug_bb2"], meta["version_id_bb2"]), (meta["slug_vw2"], meta["version_id_vw2"])):
        special_rows = build_special_rows(specials, slug)
        names = {r["name"] for r in routes}
        for r in routes:
            data = filter_route_data(r["data"], slug)
            data = merge_route_data(data, special_rows.pop(r["name"], []))
            db.add(Route(
                name=r["name"], version_id=vid, region_id=meta["region_id"],
                derives_from=r["derives_from"], data=data,
            ))
            inserted += 1
        for name, data in special_rows.items():
            if name in names:
                continue
            db.add(Route(
                name=name, version_id=vid, region_id=meta["region_id"],
                derives_from="", data=data,
            ))
            inserted += 1
            names.add(name)
        db.commit()
    return inserted


def insert_trainers(db: Session, meta: dict, trainers: list[dict], gym_leader_names: set[str]) -> dict[str, int]:
    pokemon_map = _build_pokemon_map(db)
    if not pokemon_map:
        sys.exit("AllPokemon table is empty; populate pokemon first.")
    route_candidates = [
        (r.name, r.id) for r in db.query(Route.name, Route.id).filter(Route.version_id == meta["version_id_bb2"]).all()
    ]
    records = []
    unknown_species: set[str] = set()
    for t in trainers:
        game_names = t.get("game_names") or meta["slugs"]
        pokemon_out = []
        levels = []
        for p in t["pokemon"]:
            ability = p.get("ability")
            nature = p.get("nature") or "Hardy"
            base = pokemon_map.get(p["lookup_name"])
            overlay = overlay_row(game_names[0], "complete", p["lookup_name"], getattr(base, "poke_id", None) if base else None)
            if overlay and base:
                base = patched_pokemon(base, overlay)
            if not ability and base and base.abilities:
                ability = " ".join(w.capitalize() for w in str(base.abilities[0]).split("-"))
            entry = {
                "name": p["name"], "level": p["level"], "moves": p.get("moves") or [], "ability": ability,
                "item": p.get("item"), "nature": nature, "ivs": p.get("ivs"), "evs": p.get("evs"), "index": None,
            }
            lookup = dict(entry, name=p["lookup_name"])
            if overlay and base:
                pokemon_map_overlay = dict(pokemon_map)
                pokemon_map_overlay[p["lookup_name"]] = base
                computed = _compute_pokemon_stats(lookup, pokemon_map_overlay, is_dv=False)
            else:
                computed = _compute_pokemon_stats(lookup, pokemon_map, is_dv=False)
            computed["name"] = p["name"]
            if overlay and overlay.get("types"):
                computed["types"] = overlay["types"]
            if computed["poke_id"] is None:
                unknown_species.add(p["lookup_name"])
            pokemon_out.append(computed)
            levels.append(p["level"])
        avg_level = sum(levels) / len(levels) if levels else 0.0
        route_id = fuzzy_match_route(t["location_key"], route_candidates) if route_candidates else None
        reason, important = classify_importance(
            t["trainer_name"], t["location"], gym_leader_names, game_names=tuple(game_names),
        )
        if t.get("optional") and not important:
            important = False
            reason = reason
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
            "starter_filter": t.get("starter_filter"),
            "battle_order": t["battle_order"],
            "difficulty": t.get("difficulty"),
            "pokemon": pokemon_out,
            "avg_level": avg_level,
            "is_rematch": bool(t.get("is_rematch")),
            "optional": bool(t.get("optional")),
        })

    outliers = detect_level_outliers([
        {"battle_order": r["battle_order"], "avg_level": r["avg_level"]}
        for r in records if not r["is_important"] and not r["is_rematch"] and not r["optional"]
    ])
    for r in records:
        if r["battle_order"] in outliers and not r["is_important"]:
            r["is_important"] = True
            r["importance_reason"] = "level_outlier"

    ids: dict[str, int] = {}
    for r in records:
        row = Trainer(**{k: v for k, v in r.items() if k not in ("source_id", "avg_level", "optional")})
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
    n = 0
    for slug in meta["slugs"]:
        for g in gyms:
            trainer_id = trainer_ids.get(g["leader_trainer_id"])
            if trainer_id is None:
                sys.exit(f"gym {g['gym_number']} {g.get('difficulty')}: leader {g['leader_trainer_id']} was not inserted")
            leader = db.query(Trainer).filter(Trainer.id == trainer_id).one()
            pokemon = [{"name": p["name"], "id": p.get("poke_id"), "level": p["level"]} for p in leader.pokemon]
            badge = f"data/badges/{g['badge_source']}.webp"
            db.add(Gym(
                game_name=slug,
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
                difficulty=g.get("difficulty"),
                trainer_id=trainer_id,
            ))
            n += 1
        # Easy gyms reuse the Normal leader with shifted levels already on the easy trainer.
        for g in [x for x in gyms if x.get("difficulty") == "normal"]:
            easy_id = trainer_ids.get(f"{g['leader_trainer_id']}_easy")
            if easy_id is None:
                continue
            leader = db.query(Trainer).filter(Trainer.id == easy_id).one()
            pokemon = [{"name": p["name"], "id": p.get("poke_id"), "level": p["level"]} for p in leader.pokemon]
            badge = f"data/badges/{g['badge_source']}.webp"
            db.add(Gym(
                game_name=slug,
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
                difficulty="easy",
                trainer_id=easy_id,
            ))
            n += 1
    db.commit()
    print(f"inserted {n} gyms")


def populate(db: Session) -> None:
    db.execute(text("ALTER TABLE game_files ADD COLUMN IF NOT EXISTS romhack_variant VARCHAR"))
    db.commit()
    meta = _load("meta.json")
    locations = _load("locations/locations_ordered.json")["locations"]
    routes = _load("locations/location_encounters.json")["routes"]
    specials = _load("locations/special_encounters.json")["encounters"]
    trainers = expand_difficulties(_load("trainers/trainers.json")["trainers"])
    gyms = _load("trainers/gyms.json")["gyms"]

    clear_existing(db, meta)

    obtainable = set(meta["starters"])
    obtainable.update(e[0]["name"] for r in routes for e in r["data"])
    obtainable.update(e["slug"] for e in specials)
    pokemon_pool = meta["starters"] + sorted(obtainable - set(meta["starters"]))

    insert_generation_and_versions(db, meta, locations, pokemon_pool)
    n_routes = insert_routes(db, meta, routes, specials)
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
