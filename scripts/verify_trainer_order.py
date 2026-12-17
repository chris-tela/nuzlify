"""Verify Trainer.battle_order against the cached Bulbapedia walkthrough, per game.

Source of truth: scripts/_*_audit/*bp_trainers.json, parsed from the raw
walkthrough wikitext in scripts/_bulbapedia_cache/. Each entry carries
(part, offset), giving a total order traceable to a line of wikitext.

DB rows are paired to walkthrough entries by name + occurrence (rivals by
starter, since the two sources name them differently). The verdict is the
longest non-decreasing subsequence of walkthrough ranks read in DB order:

    agreement = len(LIS) / paired

1.00 means every paired row sits in walkthrough order. Lower means rows are
genuinely out of sequence. Unpaired rows are excluded from the metric and
reported separately, since a row the walkthrough has no counterpart for
cannot be judged.
"""
from __future__ import annotations

import argparse
import bisect
import json
import re
import sys
import unicodedata
from collections import defaultdict, deque
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src" / "backend"))

from db.database import engine  # noqa: E402
from sqlalchemy import text  # noqa: E402

SCRIPTS = ROOT / "scripts"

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
    "sun":        "_sm_audit/sm_bp_trainers.json",
    "ultra-sun":  "_usum_audit/usum_bp_trainers.json",
    "brilliant-diamond": "_bdsp_audit/bdsp_bp_trainers.json",
}

NAME_ALIASES = {"leader surge": "leader lt surge"}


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
    """Consecutive runs of starter-dependent battles, which names cannot anchor."""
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


def lis_length(seq):
    """Longest non-decreasing subsequence length."""
    tails = []
    for v in seq:
        i = bisect.bisect_right(tails, v)
        if i == len(tails):
            tails.append(v)
        else:
            tails[i] = v
    return len(tails)


def pair(conn, game, rel):
    path = SCRIPTS / rel
    if not path.exists():
        return {"game": game, "status": "no-source"}

    bp = json.loads(path.read_text(encoding="utf-8"))
    bp.sort(key=lambda t: (t.get("part", 0), t.get("offset", 0)))
    for i, t in enumerate(bp):
        t["rank"] = i

    rows = conn.execute(text(
        "SELECT id, trainer_name, location, starter_filter, battle_order, data_source "
        "FROM trainer WHERE :g = ANY(game_names) ORDER BY battle_order"), {"g": game}).all()
    if not rows:
        return {"game": game, "status": "no-rows"}

    rank_of = {}
    used_ranks = set()

    bg = rival_groups(bp, lambda t: t.get("starter"))
    dg = rival_groups(rows, lambda r: r.starter_filter)
    if bg and len(bg) == len(dg):
        for b, d in zip(bg, dg):
            by_starter = defaultdict(deque)
            for t in b:
                by_starter[starter_of(t.get("starter"))].append(t)
            for r in d:
                q = by_starter.get(starter_of(r.starter_filter))
                if q:
                    t = q.popleft()
                    rank_of[r.id] = float(t["rank"])
                    used_ranks.add(t["rank"])

    by_name = defaultdict(deque)
    for t in bp:
        if t["rank"] in used_ranks:
            continue
        by_name[norm(t.get("full_name"))].append(t)

    unpaired = []
    for r in rows:
        if r.id in rank_of:
            continue
        q = by_name.get(norm(r.trainer_name))
        if q:
            rank_of[r.id] = float(q.popleft()["rank"])
        else:
            unpaired.append(r)

    paired = [r for r in rows if r.id in rank_of]
    seq = [rank_of[r.id] for r in paired]
    lis = lis_length(seq)

    return {
        "game": game, "status": "ok", "bp": len(bp), "rows": len(rows),
        "paired": len(paired), "unpaired": unpaired, "lis": lis,
        "agreement": lis / len(paired) if paired else 0.0,
        "rows_all": rows, "rank_of": rank_of, "paired_rows": paired,
        "imported": sum(1 for r in rows if r.data_source),
    }


def gym_order(conn, game, rows):
    links = conn.execute(text(
        "SELECT gym_number, trainer_id FROM gym WHERE game_name = :g "
        "AND trainer_id IS NOT NULL ORDER BY gym_number"), {"g": game}).all()
    if not links:
        return None, 0
    pos = {r.id: i for i, r in enumerate(rows)}
    seq, seen = [], set()
    for n, tid in links:
        # Kanto gyms in GSC/HGSS can be cleared in any order; only the
        # mandatory linear run is asserted.
        if n in seen or tid not in pos or n > 8:
            continue
        seen.add(n)
        seq.append(pos[tid])
    return (seq == sorted(seq)) if seq else None, len(seq)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--game")
    ap.add_argument("--detail", action="store_true",
                    help="list the out-of-place rows for the named game")
    args = ap.parse_args()

    targets = {args.game: SOURCES[args.game]} if args.game else SOURCES

    hdr = "{:20s} {:>5s} {:>5s} {:>7s} {:>7s} {:>7s} {:>5s} {:>8s}"
    print(hdr.format("game", "bp", "rows", "paired", "unpair", "agree", "gyms", "gym_asc"))
    print("-" * 74)
    results = []
    with engine.connect() as conn:
        for game, rel in targets.items():
            p = pair(conn, game, rel)
            if p["status"] != "ok":
                print("{:20s} {}".format(game, p["status"]))
                continue
            asc, ngyms = gym_order(conn, game, p["rows_all"])
            p["gym_asc"] = asc
            results.append(p)
            flag = {True: "OK", False: "BROKEN", None: "-"}[asc]
            print("{:20s} {:5d} {:5d} {:7d} {:7d} {:6.1f}% {:5d} {:>8s}".format(
                game, p["bp"], p["rows"], p["paired"], len(p["unpaired"]),
                p["agreement"] * 100, ngyms, flag))

    if args.detail and results:
        p = results[0]
        print("\n--- {}: rows out of walkthrough order ---".format(p["game"]))
        prev = -1.0
        prev_name = "(start)"
        shown = 0
        for r in p["paired_rows"]:
            rk = p["rank_of"][r.id]
            if rk < prev and shown < 40:
                print("  bo={:5d} rank={:6.0f} (prev {:6.0f} {}) {} @ {}".format(
                    r.battle_order, rk, prev, prev_name, r.trainer_name, r.location))
                shown += 1
            prev, prev_name = rk, r.trainer_name
        print("\n  unpaired sample: {}".format([r.trainer_name for r in p["unpaired"][:10]]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
