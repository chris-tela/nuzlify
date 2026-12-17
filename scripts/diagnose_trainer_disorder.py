"""Characterise WHY a game's battle_order disagrees with the walkthrough.

Two very different failures both show up as a low agreement score:

  * intra-location shuffle - the areas are in the right sequence, but trainers
    inside one area are ordered differently. Harmless for a post-gym filter,
    since the whole area falls on one side of any gym.
  * block displacement - whole areas sit in the wrong place in the sequence.
    This is what actually breaks "which trainers come after gym N".

So DB rows are collapsed into consecutive same-location runs ("blocks"), each
block given the median walkthrough rank of its members, and the block sequence
checked for monotonicity. Fragmentation - one area appearing as several
non-adjacent blocks - is reported too, since a scraper that grouped by
something other than progression tends to split areas apart.
"""
from __future__ import annotations

import argparse
import statistics
import sys
from pathlib import Path


from verify_trainer_order import SOURCES, pair  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src" / "backend"))
from db.database import engine  # noqa: E402


def blocks_of(rows, rank_of):
    """Consecutive same-location runs, with the median walkthrough rank of each."""
    out = []
    for r in rows:
        loc = (r.location or "?").strip()
        if out and out[-1]["loc"] == loc:
            out[-1]["rows"].append(r)
        else:
            out.append({"loc": loc, "rows": [r]})
    for b in out:
        ranks = [rank_of[r.id] for r in b["rows"] if r.id in rank_of]
        b["rank"] = statistics.median(ranks) if ranks else None
        b["n"] = len(b["rows"])
        b["bo"] = b["rows"][0].battle_order
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("games", nargs="+")
    ap.add_argument("--show", type=int, default=12)
    args = ap.parse_args()

    with engine.connect() as conn:
        for game in args.games:
            p = pair(conn, game, SOURCES[game])
            if p["status"] != "ok":
                print("{}: {}".format(game, p["status"]))
                continue
            rows, rank_of = p["rows_all"], p["rank_of"]
            bl = blocks_of(rows, rank_of)
            known = [b for b in bl if b["rank"] is not None]

            # How out of order are the blocks themselves?
            seq = [b["rank"] for b in known]
            inversions = sum(1 for i in range(len(seq) - 1) if seq[i + 1] < seq[i])

            # Fragmentation: locations split across several non-adjacent blocks.
            seen = {}
            for b in bl:
                seen[b["loc"]] = seen.get(b["loc"], 0) + 1
            frag = {k: v for k, v in seen.items() if v > 1}

            print("=" * 78)
            print("{}  rows={}  agreement={:.1f}%".format(
                game, len(rows), p["agreement"] * 100))
            print("  locations={}  blocks={}  block-level backward steps={}".format(
                len(seen), len(bl), inversions))
            print("  locations split into >1 block: {} (worst: {})".format(
                len(frag),
                ", ".join("{}x {}".format(v, k) for k, v in
                          sorted(frag.items(), key=lambda kv: -kv[1])[:3]) or "none"))

            # The biggest block displacements, by how far the median rank jumps back.
            jumps = []
            for i in range(len(known) - 1):
                d = known[i]["rank"] - known[i + 1]["rank"]
                if d > 0:
                    jumps.append((d, known[i], known[i + 1]))
            jumps.sort(key=lambda x: -x[0])
            if jumps:
                print("  largest backward jumps between adjacent blocks:")
                for d, a, b in jumps[:args.show]:
                    print("     -{:5.0f}  bo={:5d} {:28s}(rank {:5.0f}) -> {:28s}(rank {:5.0f})".format(
                        d, b["bo"], a["loc"][:27], a["rank"], b["loc"][:27], b["rank"]))
            print()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
