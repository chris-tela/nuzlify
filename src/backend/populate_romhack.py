"""Load any rom hack folder into the local database.

Reads a hack folder laid out as in src/data/rom_hacks/_template (meta.json plus
the JSON files its parsers write; formats in src/data/rom_hacks/schema/) and
writes the same tables the per-hack loaders (populate_run_and_bun.py and
friends) write:

* one ``generation`` row and one ``version`` row per slug, with the walkthrough
  order and the Pokémon pool (starters first),
* a ``route`` row per location with wild encounters; gifts, trades and statics
  from special_encounters.json are merged into their location's row (or get a
  row of their own),
* a ``trainer`` row per battle, with stats computed from all_pokemon,
* a ``gym`` row per gym, linked to its leader's battle.

The hack is checked with scripts/validate_romhack.py first, and nothing is
written if that finds errors.

IDs. ``generation_id``, ``region_id`` and ``version_id`` (``version_ids`` for
two-slug hacks) come from meta.json when a maintainer has assigned them. When
they are missing, local IDs from LOCAL_ID_BASE (9000) up are used instead; real
IDs are far below that, so they can't collide. A re-run reuses the IDs the
hack already has in the database.

Options a hack can set in meta.json "loader" (all optional; see
meta.schema.json): default_nature, fill_missing_ability,
trainer_stats_generation, add_trainer_locations.

Re-runnable: the hack's own rows (and nothing else) are deleted first. Refuses
to write to a database that is not on localhost: production is loaded by a
maintainer.

Usage (from the repository root):
    python src/backend/populate_romhack.py src/data/rom_hacks/pokemon_my_hack
    python src/backend/populate_romhack.py pokemon_my_hack     # same, by folder name
    make romhack HACK=pokemon_my_hack
"""
from __future__ import annotations

import argparse
import json
import sys
from copy import deepcopy
from dataclasses import dataclass, field
from pathlib import Path
from types import SimpleNamespace

from sqlalchemy import or_, text
from sqlalchemy.orm import Session

from db.models import Generation, Gym, Route, Trainer, Version
from populate_trainers import _build_pokemon_map, _compute_pokemon_stats
from romhack_meta import HACKS_DIR, slugs_of
from romhack_species import STAT_KEYS, patched_pokemon
from route_matching import fuzzy_match_route
from trainer_importance import classify_importance, detect_level_outliers

ROOT = Path(__file__).resolve().parents[2]
LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}
# Auto-assigned IDs start here. Real generation/region/version IDs are < 1000.
LOCAL_ID_BASE = 9000


class LoadError(Exception):
    """The hack can't be loaded as it is; the message says why."""


@dataclass
class Hack:
    """A hack folder's meta.json and data files, read once."""
    path: Path
    meta: dict
    locations: list[dict]
    routes: list[dict]
    specials: list[dict]
    trainers: list[dict]
    gyms: list[dict]

    @property
    def slugs(self) -> list[str]:
        return slugs_of(self.meta)

    @property
    def options(self) -> dict:
        return self.meta.get("loader") or {}

    @property
    def region_name(self) -> str:
        if self.meta.get("region_name"):
            return str(self.meta["region_name"])
        words = "".join(c if c.isalnum() else " " for c in str(self.meta.get("region", ""))).split()
        return words[0].lower() if words else "unknown"

    @property
    def stats_generation(self) -> int | None:
        opts = self.options
        if "trainer_stats_generation" in opts:
            return opts["trainer_stats_generation"]
        return self.meta.get("species_generation")


@dataclass
class Ids:
    generation_id: int
    region_id: int
    version_ids: dict[str, int]
    auto: list[str] = field(default_factory=list)  # which ones were picked here


def _read(path: Path, required: bool = True) -> dict | None:
    if not path.is_file():
        if required:
            raise LoadError(f"missing {path}")
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def read_hack(hack_dir: Path) -> Hack:
    meta = _read(hack_dir / "meta.json")
    if not slugs_of(meta):
        raise LoadError("meta.json has no slug (or slugs)")
    specials = _read(hack_dir / "locations" / "special_encounters.json", required=False)
    return Hack(
        path=hack_dir,
        meta=meta,
        locations=_read(hack_dir / "locations" / "locations_ordered.json")["locations"],
        routes=_read(hack_dir / "locations" / "location_encounters.json")["routes"],
        specials=(specials or {}).get("encounters", []),
        trainers=_read(hack_dir / "trainers" / "trainers.json")["trainers"],
        gyms=_read(hack_dir / "trainers" / "gyms.json")["gyms"],
    )


def resolve_hack_dir(arg: str) -> Path:
    path = Path(arg)
    if path.is_dir():
        return path.resolve()
    if (HACKS_DIR / arg).is_dir():
        return HACKS_DIR / arg
    raise LoadError(f"no such hack folder: {arg}")


def _title(name: str) -> str:
    return " ".join(w[:1].upper() + w[1:] for w in name.split())


# IDs

def _meta_version_id(meta: dict, slug: str) -> int | None:
    ids = meta.get("version_ids") or {}
    if slug in ids:
        return int(ids[slug])
    if meta.get("version_id") is not None and len(slugs_of(meta)) == 1:
        return int(meta["version_id"])
    return None


def _next_free(used: set[int]) -> int:
    n = LOCAL_ID_BASE
    while n in used:
        n += 1
    return n


def resolve_ids(db: Session, meta: dict) -> Ids:
    """IDs from meta.json, else the ones this hack already has, else new local ones."""
    slugs = slugs_of(meta)
    existing = {v.version_name: v for v in db.query(Version).filter(Version.version_name.in_(slugs)).all()}
    existing_gen = None
    if existing:
        gen_id = next(iter(existing.values())).generation_id
        existing_gen = db.query(Generation).filter(Generation.generation_id == gen_id).first()
    auto: list[str] = []

    generation_id = meta.get("generation_id")
    if generation_id is None:
        if existing_gen is not None:
            generation_id = existing_gen.generation_id
        else:
            generation_id = _next_free({g for (g,) in db.query(Generation.generation_id).all()})
        auto.append("generation_id")

    region_id = meta.get("region_id")
    if region_id is None:
        if existing_gen is not None:
            region_id = existing_gen.region_id
        else:
            used = {r for (r,) in db.query(Generation.region_id).all()}
            region_id = _next_free(used)
        auto.append("region_id")

    version_ids: dict[str, int] = {}
    used_versions = {v for (v,) in db.query(Version.version_id).all()}
    for slug in slugs:
        vid = _meta_version_id(meta, slug)
        if vid is None:
            if slug in existing:
                vid = existing[slug].version_id
            else:
                vid = _next_free(used_versions | set(version_ids.values()))
            auto.append(f"version_id ({slug})")
        version_ids[slug] = vid
    return Ids(int(generation_id), int(region_id), version_ids, auto)


# Clearing

def clear_existing(db: Session, hack: Hack, ids: Ids) -> None:
    slugs = hack.slugs
    n_gyms = db.query(Gym).filter(Gym.game_name.in_(slugs)).delete(synchronize_session=False)
    n_trainers = db.query(Trainer).filter(
        or_(*[Trainer.game_names.any(slug) for slug in slugs])
    ).delete(synchronize_session=False)
    # The hack's rows under its new IDs, and under the IDs it had before (local
    # IDs, before a maintainer assigned real ones).
    old_versions = db.query(Version).filter(
        or_(Version.version_name.in_(slugs), Version.version_id.in_(list(ids.version_ids.values())))
    ).all()
    version_ids = set(ids.version_ids.values()) | {v.version_id for v in old_versions}
    generation_ids = {ids.generation_id} | {v.generation_id for v in old_versions}
    n_routes = db.query(Route).filter(Route.version_id.in_(version_ids)).delete(synchronize_session=False)
    db.query(Version).filter(Version.version_id.in_(version_ids)).delete(synchronize_session=False)
    db.commit()
    for gid in generation_ids:
        if db.query(Version).filter(Version.generation_id == gid).count() == 0:
            db.query(Generation).filter(Generation.generation_id == gid).delete(synchronize_session=False)
    db.commit()
    print(f"cleared existing rows: routes={n_routes} trainers={n_trainers} gyms={n_gyms}")


# Generation / version

def pokemon_pool(hack: Hack) -> list[str]:
    starters = list(hack.meta.get("starters") or [])
    obtainable = set(starters)
    obtainable.update(row[0]["name"] for r in hack.routes for row in r["data"])
    obtainable.update(e["slug"] for e in hack.specials)
    return starters + sorted(obtainable - set(starters))


def insert_generation_and_versions(db: Session, hack: Hack, ids: Ids) -> None:
    towns = [_title(loc["name"]) for loc in hack.locations if loc.get("category") == "town"]
    pool = pokemon_pool(hack)
    db.add(Generation(
        generation_id=ids.generation_id,
        pokemon=list(hack.meta.get("starters") or []),
        region_id=ids.region_id,
        region_name=hack.region_name,
        regional_cities=list(dict.fromkeys(towns)),
        version_groups=hack.slugs,
    ))
    db.flush()
    ordered = [loc["name"] for loc in hack.locations]
    for slug in hack.slugs:
        db.add(Version(
            generation_id=ids.generation_id,
            version_id=ids.version_ids[slug],
            version_name=slug,
            region_name=hack.region_name,
            locations_ordered=ordered,
            pokemon_pool=pool,
        ))
    db.commit()
    # Explicit maintainer IDs: keep the sequences ahead of them, as the other
    # loaders do. Local IDs are left out so the sequences don't jump to 9000.
    if not ids.auto:
        for table, col in (("generation", "generation_id"), ("version", "version_id")):
            db.execute(text(
                f"SELECT setval(pg_get_serial_sequence('public.{table}', '{col}'), "
                f"GREATEST((SELECT max({col}) FROM public.{table}), 1))"
            ))
        db.commit()


# Routes

def _parent_of(name: str, names) -> str:
    """The longest known location that ``name`` extends ("route 5 north" -> "route 5")."""
    for candidate in sorted(names, key=len, reverse=True):
        if name.startswith(candidate + " "):
            return candidate
    return ""


def _for_slug(game_names, slug: str, all_slugs: list[str]) -> bool:
    """Whether a row tagged with ``game_names`` (a list, or "a / b") belongs to ``slug``.

    Untagged rows, and rows naming none of the hack's slugs, belong to all of them.
    """
    if len(all_slugs) == 1 or not game_names:
        return True
    if isinstance(game_names, str):
        game_names = [g.strip() for g in game_names.split("/")]
    if not any(g in all_slugs for g in game_names):
        return True
    return slug in game_names


def filter_route_data(data: list, slug: str, all_slugs: list[str]) -> list:
    """The encounter rows of one slug, in a two-slug hack (single-slug data is kept as is)."""
    if len(all_slugs) == 1:
        return data
    kept = []
    for row in data:
        game = row[3].get("game_name") if len(row) > 3 and isinstance(row[3], dict) else None
        if _for_slug(game, slug, all_slugs):
            cloned = deepcopy(row)
            cloned[3] = {"game_name": slug}
            kept.append(cloned)
    return kept


def build_special_rows(hack: Hack, slug: str) -> dict[str, list]:
    """Gift/static/trade entries grouped by location, in route.data shape."""
    by_route: dict[str, dict[str, dict]] = {}
    for e in hack.specials:
        if not e.get("location"):
            continue  # roaming Pokémon have no fixed place
        if not _for_slug(e.get("game_names"), slug, hack.slugs):
            continue
        bucket = by_route.setdefault(e["location"], {})
        level = e.get("level") or None  # 0 means "depends on the player"
        entry = bucket.setdefault(f"{e['slug']}|{e['method']}", {
            "slug": e["slug"], "method": e["method"], "min": level or 1, "max": level or 1,
        })
        if level:
            entry["min"] = min(entry["min"], level)
            entry["max"] = max(entry["max"], level)
    return {
        route: [
            [
                {"name": x["slug"]},
                {"min_level": x["min"]},
                {"max_level": x["max"]},
                {"game_name": slug},
                {"region_name": hack.region_name},
                [{"method": x["method"], "rates": {"default": 100}, "special": False, "special_condition": None}],
            ]
            for x in entries.values()
        ]
        for route, entries in by_route.items()
    }


def merge_route_data(wild: list, special: list) -> list:
    """Add special encounters to a wild table, merging methods for repeats."""
    by_name = {row[0]["name"]: row for row in wild}
    out = list(wild)
    for row in special:
        existing = by_name.get(row[0]["name"])
        if existing is None:
            out.append(row)
            by_name[row[0]["name"]] = row
            continue
        if row[1]["min_level"] and existing[1]["min_level"] is not None:
            existing[1]["min_level"] = min(existing[1]["min_level"], row[1]["min_level"])
        if existing[2]["max_level"] is not None:
            existing[2]["max_level"] = max(existing[2]["max_level"], row[2]["max_level"])
        existing[5].extend(row[5])
    return out


def insert_routes(db: Session, hack: Hack, ids: Ids) -> int:
    inserted = 0
    region_id = ids.region_id
    for slug in hack.slugs:
        vid = ids.version_ids[slug]
        special_rows = build_special_rows(hack, slug)
        names = {r["name"] for r in hack.routes}
        # A new row's parent can be any place with encounters or in the walkthrough.
        parents = names | {loc["name"] for loc in hack.locations}
        for r in hack.routes:
            data = filter_route_data(deepcopy(r["data"]), slug, hack.slugs)
            data = merge_route_data(data, special_rows.pop(r["name"], []))
            db.add(Route(name=r["name"], version_id=vid, region_id=region_id,
                         derives_from=r.get("derives_from") or "", data=data))
            inserted += 1
        # Locations that only have gifts, trades or statics get their own row.
        for name, data in special_rows.items():
            db.add(Route(name=name, version_id=vid, region_id=region_id,
                         derives_from=_parent_of(name, parents), data=data))
            names.add(name)
            inserted += 1
        if hack.options.get("add_trainer_locations"):
            keys = sorted({t["location_key"] for t in hack.trainers
                           if t.get("location_key") and _for_slug(t.get("game_names"), slug, hack.slugs)})
            for key in keys:
                if key in names:
                    continue
                db.add(Route(name=key, version_id=vid, region_id=region_id,
                             derives_from=_parent_of(key, parents), data=[]))
                names.add(key)
                inserted += 1
        db.commit()
    return inserted


# Trainers

def _load_overlay(hack: Hack) -> dict[str, dict]:
    """species/complete_overlay.json by slug and by dex number, for hacks with a Complete variant."""
    if "complete" not in (hack.meta.get("variants") or []):
        return {}
    data = _read(hack.path / "species" / "complete_overlay.json", required=False)
    index: dict[str, dict] = {}
    for row in (data or {}).get("pokemon", []):
        slug = (row.get("slug") or "").lower()
        if slug:
            index[slug] = row
        poke_id = row.get("poke_id") or row.get("dex")
        if poke_id is not None:
            index[str(poke_id)] = row
    return index


def boss_battles(hack: Hack) -> set[int]:
    """battle_orders of the capped fights in meta.json level_caps (object form).

    Matches src/frontend/src/utils/levelCaps.ts: a cap covers the fights with
    its trainer_name and location after the previous cap, up to its battle_order.
    """
    caps = [c for c in hack.meta.get("level_caps") or [] if isinstance(c, dict)]
    out: set[int] = set()
    previous = -1
    for cap in caps:
        for t in hack.trainers:
            if (t["trainer_name"] == cap["trainer_name"] and t["location"] == cap["location"]
                    and previous < t["battle_order"] <= cap["battle_order"]):
                out.add(t["battle_order"])
        previous = cap["battle_order"]
    return out


def _overlay_only_species(row: dict, pokemon_map: dict):
    """A stand-in AllPokemon for a species only the hack has (a new evolution or a boss).

    The overlay gives its types and stats. ``base_slug`` names the real species it
    is a form of (Battle Bond Kecleon), whose dex number and sprite it then uses.
    """
    base = pokemon_map.get(row.get("base_slug") or "")
    if base is not None:
        return base
    if not all(row.get(k) for k in STAT_KEYS):
        return None
    return SimpleNamespace(
        poke_id=None, name=row["slug"], types=[], past_types=None, abilities=[], past_base_stats=None,
        **{k: row[k] for k in STAT_KEYS},
    )


def trainer_pokemon(p: dict, pokemon_map: dict, overlay: dict, hack: Hack) -> dict:
    opts = hack.options
    base = pokemon_map.get(p["lookup_name"])
    if base is None and p["lookup_name"] in overlay:
        base = _overlay_only_species(overlay[p["lookup_name"]], pokemon_map)
    row = None
    if overlay:
        row = overlay.get(p["lookup_name"]) or (overlay.get(str(base.poke_id)) if base else None)
    if row and base:
        base = patched_pokemon(base, row)
    ability = p.get("ability")
    if not ability and opts.get("fill_missing_ability") and base and base.abilities:
        ability = " ".join(w.capitalize() for w in str(base.abilities[0]).split("-"))
    entry = {
        "name": p["lookup_name"], "level": p["level"], "moves": p.get("moves") or [], "ability": ability,
        "item": p.get("item"), "nature": p.get("nature") or opts.get("default_nature"),
        "ivs": p.get("ivs"), "evs": p.get("evs"), "index": None,
    }
    lookup_map = pokemon_map
    if row and base:
        lookup_map = dict(pokemon_map)
        lookup_map[p["lookup_name"]] = base
    computed = _compute_pokemon_stats(entry, lookup_map, is_dv=False, generation=hack.stats_generation, use_evs=True)
    computed["name"] = p["name"]
    if row and row.get("types"):
        computed["types"] = row["types"]
    if p.get("level_offset") is not None:
        computed["level_offset"] = p["level_offset"]
    if base and (row or "level_offset" in computed):
        # The damage calculator needs the hack's own, and a scaled level's stats are worked out in the app.
        computed["base_stats"] = {k.removeprefix("base_"): getattr(base, k) for k in STAT_KEYS}
    # Silvally's memories set its type (RKS System); all_pokemon has only the
    # Normal base form, so stats come from it and the type from the slug.
    if p["lookup_name"].startswith("silvally-"):
        computed["types"] = [p["lookup_name"].split("-", 1)[1]]
    return computed


def insert_trainers(db: Session, hack: Hack, ids: Ids) -> dict[str, int]:
    pokemon_map = _build_pokemon_map(db)
    if not pokemon_map:
        raise LoadError("the all_pokemon table is empty; load the reference data first (python scripts/dev_seed.py)")
    overlay = _load_overlay(hack)
    candidates_by_slug = {
        slug: [(r.name, r.id) for r in
               db.query(Route.name, Route.id).filter(Route.version_id == vid).order_by(Route.id).all()]
        for slug, vid in ids.version_ids.items()
    }
    gym_leader_names = {g["trainer_name"].lower() for g in hack.gyms}
    capped = boss_battles(hack)

    records = []
    unknown_species: set[str] = set()
    for t in hack.trainers:
        game_names = [g for g in (t.get("game_names") or hack.slugs) if g in hack.slugs] or hack.slugs
        pokemon_out, levels = [], []
        for p in t["pokemon"]:
            computed = trainer_pokemon(p, pokemon_map, overlay, hack)
            if computed["stats"] is None:
                unknown_species.add(p["lookup_name"])
            pokemon_out.append(computed)
            levels.append(p["level"])
        candidates = candidates_by_slug[game_names[0]]
        route_id = fuzzy_match_route(t["location_key"], candidates) if candidates and t.get("location_key") else None
        reason, important = classify_importance(
            t["trainer_name"], t["location"], gym_leader_names, game_names=tuple(game_names),
        )
        if t.get("importance"):  # the hack's docs say what kind of fight it is
            reason, important = t["importance"], True
        is_boss = bool(t.get("is_boss")) or t["battle_order"] in capped
        if is_boss and not important:
            reason, important = "boss", True
        records.append({
            "source_id": t["id"],
            "generation": ids.generation_id,
            "game_names": game_names,
            "trainer_name": t["trainer_name"],
            "trainer_image": t.get("sprite") or "",
            "location": t["location"],
            "route_id": route_id,
            "is_important": important,
            "importance_reason": reason,
            "is_boss": is_boss,
            "starter_filter": t.get("starter_filter"),
            "battle_order": t["battle_order"],
            "difficulty": t.get("difficulty"),
            "is_rematch": bool(t.get("is_rematch")),
            "pokemon": pokemon_out,
            "avg_level": sum(levels) / len(levels) if levels else 0.0,
            "skip_outliers": bool(t.get("is_rematch") or t.get("is_post_game") or t.get("optional")),
        })

    # Rematch, post-game and optional fights are high-level by design; only the
    # main story is scanned for trainers that stand out from their neighbours.
    outliers = detect_level_outliers([
        {"battle_order": r["battle_order"], "avg_level": r["avg_level"]}
        for r in records if not r["is_important"] and not r["skip_outliers"]
    ])
    for r in records:
        if r["battle_order"] in outliers and not r["is_important"]:
            r["is_important"] = True
            r["importance_reason"] = "level_outlier"

    ids_by_source: dict[str, int] = {}
    for r in records:
        row = Trainer(**{k: v for k, v in r.items() if k not in ("source_id", "avg_level", "skip_outliers")})
        db.add(row)
        db.flush()
        # Ids should be unique (the validator warns when not); as in the other
        # loaders, a repeated id points at its last battle.
        ids_by_source[r["source_id"]] = row.id
    db.commit()
    if unknown_species:
        print(f"  [WARN] species without an all_pokemon row (no stats): {sorted(unknown_species)}")
    n_imp = sum(1 for r in records if r["is_important"])
    print(f"inserted {len(records)} trainers ({n_imp} important, {sum(r['is_boss'] for r in records)} bosses)")
    return ids_by_source


def insert_gyms(db: Session, hack: Hack, trainer_ids: dict[str, int]) -> int:
    n = 0
    for slug in hack.slugs:
        for g in hack.gyms:
            if not _for_slug(g.get("game_names"), slug, hack.slugs):
                continue
            trainer_id = trainer_ids.get(g["leader_trainer_id"])
            if trainer_id is None:
                raise LoadError(f"gym {g['gym_number']}: leader {g['leader_trainer_id']} is not a trainer id")
            leader = db.query(Trainer).filter(Trainer.id == trainer_id).one()
            badge = f"data/badges/{g['badge_source']}.webp" if g.get("badge_source") else None
            db.add(Gym(
                game_name=slug,
                gym_number=g["gym_number"],
                gym_path=badge,
                badge_path=badge,
                location=g["location"],
                trainer_name=g["trainer_name"],
                trainer_image=leader.trainer_image,
                badge_name=g["badge_name"],
                badge_type=g.get("badge_type"),
                pokemon=[{"name": p["name"], "id": p.get("poke_id"), "level": p["level"]} for p in leader.pokemon],
                gym_subtype=None,
                difficulty=g.get("difficulty"),
                trainer_id=trainer_id,
            ))
            n += 1
    db.commit()
    print(f"inserted {n} gyms")
    return n


# Entry points

def _require_local(db: Session) -> None:
    host = db.get_bind().url.host or "localhost"
    if host not in LOCAL_HOSTS:
        raise LoadError(f"refusing to load into a non-local database ({host}); "
                        "production is loaded by a maintainer")


def validate_first(hack_dir: Path) -> None:
    sys.path.insert(0, str(ROOT / "scripts"))
    import validate_romhack

    report = validate_romhack.validate(hack_dir)
    for msg in report.warnings:
        print(f"  warning: {msg}")
    if report.errors:
        for msg in report.errors:
            print(f"  error: {msg}")
        raise LoadError(f"{hack_dir.name} has {len(report.errors)} validation error(s); "
                        "fix them (python scripts/validate_romhack.py) or pass --skip-validation")


def populate(db: Session, hack_dir: Path, validate: bool = True) -> Ids:
    _require_local(db)
    if validate:
        validate_first(hack_dir)
    hack = read_hack(hack_dir)
    ids = resolve_ids(db, hack.meta)
    clear_existing(db, hack, ids)
    insert_generation_and_versions(db, hack, ids)
    print(f"inserted {insert_routes(db, hack, ids)} routes")
    trainer_ids = insert_trainers(db, hack, ids)
    insert_gyms(db, hack, trainer_ids)

    versions = ", ".join(f"{slug}={vid}" for slug, vid in ids.version_ids.items())
    print(f"loaded {', '.join(hack.slugs)}: generation_id={ids.generation_id} "
          f"region_id={ids.region_id} version_id {versions}")
    if ids.auto:
        print(f"  local IDs picked for {', '.join(ids.auto)} (meta.json has none). They start at "
              f"{LOCAL_ID_BASE}, so they can't collide with real ones; a maintainer assigns the real IDs.")
    print("Restart the API (or wait up to 5 minutes) for it to pick up the new rows.")
    return ids


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Load a rom hack folder into the local database.")
    parser.add_argument("hack", help="hack folder, or its name under src/data/rom_hacks/")
    parser.add_argument("--skip-validation", action="store_true",
                        help="load even if scripts/validate_romhack.py finds errors")
    args = parser.parse_args(argv)

    from db.database import SessionLocal

    session = SessionLocal()
    try:
        populate(session, resolve_hack_dir(args.hack), validate=not args.skip_validation)
    except LoadError as exc:
        session.rollback()
        print(f"error: {exc}", file=sys.stderr)
        return 1
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
