"""Import trainers the DB has no rows for, from the cached Bulbapedia walkthrough.

The DB's trainer data is ROM-extracted: every Pokemon carries moves, nature,
IVs, ability and a ROM `index`. The walkthrough gives only species, level and
gender. So these imports are deliberately lower fidelity, and are marked
`data_source = 'bulbapedia-walkthrough'` so the UI and damage calculator can
say so rather than presenting them as equivalent.

Only whole locations absent from the DB are imported. A walkthrough entry whose
location already has rows is skipped: those are almost always a name-matching
artifact (rival battles named differently on each side), not a real gap, and
importing them would duplicate.

Ordering: the game's rows are renumbered so new trainers sit at their
walkthrough position among the existing ones.

    python scripts/import_missing_trainers.py --game firered
    python scripts/import_missing_trainers.py --game firered --commit
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from collections import defaultdict, deque
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src" / "backend"))

import populate_trainers as pt  # noqa: E402
from db.database import engine, SessionLocal  # noqa: E402
from db.models import Trainer  # noqa: E402
from sqlalchemy import text  # noqa: E402

SCRIPTS = ROOT / "scripts"

# game -> (walkthrough json, games sharing these rows, generation, sprite prefix)
GAMES = {
    "firered": ("_frlg_audit/frlg_bp_trainers.json", ["firered", "leafgreen"], 3, "frlg"),
    "red": ("_gen1_audit/redblue_bp_trainers.json", ["red", "blue"], 1, "rg"),
    "yellow": ("_gen1_audit/yellow_bp_trainers.json", ["yellow"], 1, "y"),
    "gold": ("_gs_audit/gs_bp_trainers.json", ["gold", "silver"], 2, "gs"),
    "crystal": ("_crystal_audit/crystal_bp_trainers.json", ["crystal"], 2, "gs"),
    "ruby": ("_rs_audit/rs_bp_trainers.json", ["ruby", "sapphire"], 3, "rs"),
    "emerald": ("_emerald_audit/bp_trainers.json", ["emerald"], 3, "rs"),
    "diamond": ("_dp_audit/dp_bp_trainers.json", ["diamond", "pearl"], 4, "dp"),
    "platinum": ("_plat_audit/plat_bp_trainers.json", ["platinum"], 4, "dp"),
    "heartgold": ("_hgss_audit/hgss_bp_trainers.json", ["heartgold", "soulsilver"], 4, "hgss"),
    "black": ("_bw_audit/bw_bp_trainers.json", ["black", "white"], 5, "bw"),
    "black-2": ("_b2w2_audit/b2w2_bp_trainers.json", ["black-2", "white-2"], 5, "b2w2"),
    "x": ("_xy_audit/xy_bp_trainers.json", ["x", "y"], 6, "xy"),
    "sun": ("_sm_audit/sm_bp_trainers.json", ["sun", "moon"], 7, "sm"),
    "ultra-sun": ("_usum_audit/usum_bp_trainers.json", ["ultra-sun", "ultra-moon"], 7, "usum"),
}

SOURCE_TAG = "bulbapedia-walkthrough"

# Narrative sub-headings the parser recorded as locations. The trainers under
# them belong to the enclosing area, so they are re-attributed rather than
# imported under a prose "location".
PROSE_LOCATION = re.compile(
    r"^(now that|meet |back to |after |once |head |go |return)", re.IGNORECASE)


# AllPokemon keys the gendered Nidoran forms as "nidoran-f"/"nidoran-m", while
# the walkthrough writes the symbol or a trailing letter. Without this the two
# species fail to resolve and their rows land with no poke_id, types or stats.
SPECIES_ALIASES = {
    "nidoran f": "nidoran-f", "nidoran m": "nidoran-m",
    "nidoran♀": "nidoran-f", "nidoran♂": "nidoran-m",
    "nidoran-female": "nidoran-f", "nidoran-male": "nidoran-m",
}


def species_name(raw: str) -> str:
    """Map a walkthrough species spelling onto the AllPokemon lookup name."""
    if not raw:
        return raw
    k = re.sub(r"\s+", " ", raw.strip().lower())
    return SPECIES_ALIASES.get(k, raw)


def nm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\s*\(.*?\)\s*", " ", s).replace("&", " and ")
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    s = re.sub(r"\s+", " ", s)
    s = re.sub(r"\s+\d+$", "", s)
    return {"leader surge": "leader lt surge"}.get(s, s)


def lk(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\s*\(.*?\)\s*", " ", s).replace(".", "")
    s = re.sub(r"\s+b?\d{1,2}f$", "", s)
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def resolve_prose_locations(bp: list[dict]) -> None:
    """Replace narrative headings with the last real location seen before them."""
    last = ""
    for t in bp:
        loc = (t.get("location") or "").strip()
        if loc and not PROSE_LOCATION.match(loc) and len(loc) <= 40:
            last = loc
        elif loc:
            t["location"] = last


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--game", required=True, choices=sorted(GAMES))
    ap.add_argument("--commit", action="store_true")
    args = ap.parse_args()

    rel, game_names, generation, sprite_prefix = GAMES[args.game]
    game = args.game

    bp = json.loads((SCRIPTS / rel).read_text(encoding="utf-8"))
    bp.sort(key=lambda t: (t.get("part", 0), t.get("offset", 0)))
    resolve_prose_locations(bp)
    for i, t in enumerate(bp):
        t["rank"] = i

    # Adding the column is a schema change, so it is applied deliberately rather
    # than as a side effect of this script: a dry run must write nothing at all.
    with engine.connect() as conn:
        if not conn.execute(text(
                "SELECT count(*) FROM information_schema.columns "
                "WHERE table_name = 'trainer' AND column_name = 'data_source'")).scalar():
            print("ABORT: trainer.data_source does not exist. Apply it first:\n"
                  "    ALTER TABLE trainer ADD COLUMN data_source VARCHAR;")
            return 1

    db = SessionLocal()
    try:
        rows = db.query(Trainer).filter(Trainer.game_names.any(game)) \
                 .order_by(Trainer.battle_order).all()
        db_locs = {lk(r.location) for r in rows}

        # Pair existing rows to walkthrough entries so new ones can be slotted in.
        by_name = defaultdict(deque)
        for t in bp:
            by_name[nm(t["full_name"])].append(t)
        rank_to_row: dict[int, Trainer] = {}
        leftovers: list[Trainer] = []
        for r in rows:
            q = by_name.get(nm(r.trainer_name))
            if q:
                rank_to_row[q.popleft()["rank"]] = r
            else:
                leftovers.append(r)

        new_entries = [t for t in bp
                       if t["rank"] not in rank_to_row
                       and lk(t.get("location") or "") not in db_locs
                       and (t.get("location") or "").strip()]

        print(f"game={game}  db_rows={len(rows)}  walkthrough={len(bp)}")
        print(f"  paired to existing rows : {len(rank_to_row)}")
        print(f"  existing rows unpaired  : {len(leftovers)}")
        print(f"  NEW trainers to import  : {len(new_entries)}")
        locs = defaultdict(int)
        for t in new_entries:
            locs[t["location"]] += 1
        for loc, n in sorted(locs.items(), key=lambda kv: -kv[1])[:12]:
            print(f"      {n:3d}  {loc}")

        if not new_entries:
            print("nothing to import")
            return 0

        pokemon_map = pt._build_pokemon_map(db)
        available = pt._build_available_sprites()
        is_dv = generation <= 2

        built = []
        for t in new_entries:
            pokes = []
            for p in t.get("pokemon") or []:
                # A few walkthrough rows omit the level (story battles shown
                # without a party table). Stats cannot be computed without it.
                if not p.get("name") or not p.get("level"):
                    continue
                rec = pt._compute_pokemon_stats(
                    {"name": species_name(p.get("name")), "level": p.get("level"),
                     "moves": p.get("moves") or [], "ability": p.get("ability") or None,
                     "item": p.get("item") or None, "nature": p.get("nature") or None},
                    pokemon_map, is_dv)
                if rec:
                    pokes.append(rec)
            built.append((t, pokes))

        resolved = sum(1 for _, ps in built for p in ps if p.get("poke_id"))
        total_p = sum(len(ps) for _, ps in built)
        print(f"  pokemon resolved to poke_id: {resolved}/{total_p}")

        if not args.commit:
            print("\nDry run. Re-run with --commit to import.")
            return 0

        # Insert, then renumber the whole block so new rows sit in walkthrough order.
        base = rows[0].battle_order
        created: dict[int, Trainer] = {}
        for t, pokes in built:
            tr = Trainer(
                generation=generation,
                game_names=game_names,
                trainer_name=t["full_name"],
                trainer_image=pt._resolve_trainer_sprite(t["full_name"], sprite_prefix, available),
                location=t["location"],
                route_id=None,
                is_important=False,
                importance_reason=None,
                starter_filter=(t.get("starter") or None),
                battle_order=0,
                difficulty=None,
                is_rematch=False,
                pokemon=pokes,
                data_source=SOURCE_TAG,
            )
            db.add(tr)
            created[t["rank"]] = tr
        db.flush()

        # Existing rows keep their current order, which is already correct
        # and verified. Each new trainer is spliced in after the last
        # existing row that precedes it in the walkthrough.
        row_index = {id(r): i for i, r in enumerate(rows)}
        after: dict[int, list[Trainer]] = defaultdict(list)
        last_idx = -1
        for t in bp:
            rk = t["rank"]
            if rk in rank_to_row:
                last_idx = row_index[id(rank_to_row[rk])]
            elif rk in created:
                after[last_idx].append(created[rk])

        ordered: list[Trainer] = list(after.get(-1, []))
        for i, r in enumerate(rows):
            ordered.append(r)
            ordered.extend(after.get(i, []))

        assert len(ordered) == len(rows) + len(created), "row count mismatch"
        assert [t for t in ordered if id(t) in row_index] == rows, \
            "existing rows must keep their relative order"

        for i, tr in enumerate(ordered):
            tr.battle_order = base + i
        db.commit()

        print(f"\nimported {len(created)} trainers; renumbered {len(ordered)} rows "
              f"({base}..{base + len(ordered) - 1})")
    finally:
        db.close()

    with engine.connect() as conn:
        n, lo, hi, tagged = conn.execute(text(
            "SELECT count(*), min(battle_order), max(battle_order), "
            "count(*) FILTER (WHERE data_source = :s) FROM trainer WHERE :g = ANY(game_names)"),
            {"g": game, "s": SOURCE_TAG}).one()
        print(f"verify: rows={n} range={lo}..{hi} gapless={(hi-lo+1)==n} imported_tagged={tagged}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
