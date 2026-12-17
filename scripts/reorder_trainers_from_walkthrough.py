"""Reorder Trainer.battle_order to the Bulbapedia walkthrough sequence, all games.

Source of truth: the raw walkthrough wikitext in scripts/_bulbapedia_cache/,
as parsed into scripts/_*_audit/*bp_trainers.json. Every entry carries
(part, offset), its Part file and byte position, giving a total order that
traces back to a line of wikitext. version.locations_ordered is NOT an input:
it is a lossy flattening of the same source that dropped revisits.

Vs. Seeker entries are kept: `38=Vs. Seeker` marks a trainer as rematchable,
not as a rematch.

Rows are renumbered in place, so ids and gym.trainer_id links survive.
ROM hacks have no Bulbapedia walkthrough and are left alone.

    python scripts/reorder_trainers_from_walkthrough.py                  # dry run, all games
    python scripts/reorder_trainers_from_walkthrough.py --game firered   # one game
    python scripts/reorder_trainers_from_walkthrough.py --commit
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

from db.database import engine  # noqa: E402
from gen7_totem_order import PAIR_OF_GAME, place_totems  # noqa: E402
from sqlalchemy import text  # noqa: E402

SCRIPTS = ROOT / "scripts"

# game_name -> parsed walkthrough for that game's source file. Paired versions
# share one set of Trainer rows, so only the first of each pair is renumbered.
SOURCES = {
    "red":        "_gen1_audit/redblue_bp_trainers.json",
    "yellow":     "_gen1_audit/yellow_bp_trainers.json",
    "gold":       "_gs_audit/gs_bp_trainers.json",
    "crystal":    "_crystal_audit/crystal_bp_trainers.json",
    "ruby":       "_rs_audit/rs_bp_trainers.json",
    "emerald":    "_emerald_audit/bp_trainers.json",
    "firered":    "_frlg_audit/frlg_bp_trainers.json",
    "diamond":    "_dp_audit/dp_bp_trainers.json",
    "platinum":   "_plat_audit/plat_bp_trainers.json",
    "heartgold":  "_hgss_audit/hgss_bp_trainers.json",
    "black":      "_bw_audit/bw_bp_trainers.json",
    "black-2":    "_b2w2_audit/b2w2_bp_trainers.json",
    "x":          "_xy_audit/xy_bp_trainers.json",
    "omega-ruby": "_oras_audit/oras_bp_trainers.json",
    "sun":        "_sm_audit/sm_bp_trainers.json",
    "ultra-sun":  "_usum_audit/usum_bp_trainers.json",
    "brilliant-diamond": "_bdsp_audit/bdsp_bp_trainers.json",
}

RIVAL_RE = re.compile(r"^(rival|champion)\b", re.IGNORECASE)

NAME_ALIASES = {
    "leader surge": "leader lt surge",
}


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\s*\(.*?\)\s*", " ", s).replace("&", " and ")
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    s = re.sub(r"\s+", " ", s)
    s = re.sub(r"\s+\d+$", "", s)
    return NAME_ALIASES.get(s, s)


def starter_of(v) -> str:
    return (v or "").strip().lower()


def rival_groups(items, starter_field):
    """
    Consecutive runs of starter-dependent battles.

    Rival names differ between the two sources: Bulbapedia uses the character
    ("Blue", "Silver", "Pokémon Trainer Barry") while the DB rewrites them to
    "Rival N", so names cannot anchor these. What both sides do record is the
    starter the battle varies on, which identifies exactly the same battles.
    """
    groups, cur = [], []
    for it in items:
        if starter_of(starter_field(it)):
            cur.append(it)
        elif cur:
            groups.append(cur)
            cur = []
    if cur:
        groups.append(cur)
    return groups


def plan(conn, game: str, rel: str):
    path = SCRIPTS / rel
    if not path.exists():
        return {"game": game, "status": "no-source"}

    bp = json.loads(path.read_text(encoding="utf-8"))
    bp.sort(key=lambda t: (t.get("part", 0), t.get("offset", 0)))
    for i, t in enumerate(bp):
        t["rank"] = i

    rows = conn.execute(text(
        "SELECT id, trainer_name, location, starter_filter, battle_order "
        "FROM trainer WHERE :g = ANY(game_names) ORDER BY battle_order"), {"g": game}).all()
    if not rows:
        return {"game": game, "status": "no-rows"}

    base = rows[0].battle_order
    rank_of: dict[int, float] = {}
    rival_ids: set[int] = set()

    bg = rival_groups(bp, lambda t: t.get("starter"))
    dg = rival_groups(rows, lambda r: r.starter_filter)
    rival_note = ""
    if bg and len(bg) == len(dg):
        for b, d in zip(bg, dg):
            by_starter = defaultdict(deque)
            for t in b:
                by_starter[starter_of(t.get("starter"))].append(t)
            for r in d:
                q = by_starter.get(starter_of(r.starter_filter)) or None
                if q:
                    rank_of[r.id] = float(q.popleft()["rank"])
                    rival_ids.add(r.id)
        rival_note = f"rival groups {len(bg)} matched"
    else:
        rival_note = f"rival groups differ (bp {len(bg)} / db {len(dg)}) - name matching only"

    by_name: dict[str, deque] = defaultdict(deque)
    for t in bp:
        if t["rank"] in {rank_of.get(i) for i in rival_ids}:
            continue
        by_name[norm(t.get("full_name"))].append(t)

    unmatched = []
    for r in rows:
        if r.id in rank_of:
            continue
        q = by_name.get(norm(r.trainer_name))
        if q:
            rank_of[r.id] = float(q.popleft()["rank"])
        else:
            unmatched.append(r)

    prev = -1.0
    tie = defaultdict(int)
    key = {}
    for r in rows:
        if r.id in rank_of:
            prev = rank_of[r.id]
            key[r.id] = (prev, 0, r.battle_order)
        else:
            tie[prev] += 1
            key[r.id] = (prev, tie[prev], r.battle_order)

    ordered = sorted(rows, key=lambda r: key[r.id])
    # The walkthrough has no Totem entries, so they would stay wherever the
    # source put them: the end of the file, after the postgame.
    if game in PAIR_OF_GAME:
        ordered = place_totems(ordered, PAIR_OF_GAME[game])
    updates = [(r.id, base + i) for i, r in enumerate(ordered) if r.battle_order != base + i]

    return {
        "game": game, "status": "ok", "bp": len(bp), "rows": len(rows),
        "matched": len(rank_of), "unmatched": unmatched, "updates": updates,
        "ordered": ordered, "base": base, "rival_note": rival_note,
    }


def gym_check(conn, game: str, ordered, base):
    """Do the gym battles come out in gym_number order?"""
    links = conn.execute(text(
        "SELECT g.gym_number, g.trainer_id FROM gym g "
        "WHERE g.game_name = :g AND g.trainer_id IS NOT NULL "
        "ORDER BY g.gym_number"), {"g": game}).all()
    if not links:
        return None, []
    pos = {r.id: i for i, r in enumerate(ordered)}
    seq, seen = [], set()
    for n, tid in links:
        # Kanto's gyms in GSC/HGSS can be cleared in any order, so only the
        # mandatory linear run is asserted.
        if n in seen or tid not in pos or n > 8:
            continue
        seen.add(n)
        seq.append((n, pos[tid]))
    vals = [p for _, p in seq]
    return vals == sorted(vals), seq


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--commit", action="store_true")
    ap.add_argument("--game")
    args = ap.parse_args()

    targets = {args.game: SOURCES[args.game]} if args.game else SOURCES

    print(f"{'game':20s} {'bp':>5s} {'rows':>5s} {'matched':>8s} {'unmatch':>8s} "
          f"{'renum':>6s}  gym_order")
    print("-" * 72)
    plans = []
    with engine.connect() as conn:
        for game, rel in targets.items():
            p = plan(conn, game, rel)
            if p["status"] != "ok":
                print(f"{game:20s} {p['status']}")
                continue
            ok, _ = gym_check(conn, game, p["ordered"], p["base"])
            p["gym_ok"] = ok
            plans.append(p)
            pct = p["matched"] / p["rows"] * 100
            flag = {True: "OK", False: "OUT OF ORDER", None: "-"}[ok]
            print(f"{game:20s} {p['bp']:5d} {p['rows']:5d} {p['matched']:5d}"
                  f"({pct:3.0f}%) {len(p['unmatched']):8d} {len(p['updates']):6d}  {flag}")

    print()
    for p in plans:
        if p["matched"] / p["rows"] < 0.85 or p["gym_ok"] is False:
            print(f"!! {p['game']}: {p['rival_note']}; "
                  f"unmatched sample: {[r.trainer_name for r in p['unmatched'][:6]]}")

    if not args.commit:
        print("\nDry run. Re-run with --commit to apply.")
        return 0

    applied = 0
    with engine.begin() as conn:
        for p in plans:
            if p["matched"] / p["rows"] < 0.75:
                print(f"skipping {p['game']} (needs review)")
                continue
            if p["updates"]:
                conn.execute(text("UPDATE trainer SET battle_order = :bo WHERE id = :id"),
                             [{"id": i, "bo": bo} for i, bo in p["updates"]])
                applied += len(p["updates"])
                print(f"  {p['game']}: renumbered {len(p['updates'])} rows")
    print(f"\ntotal rows renumbered: {applied}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
