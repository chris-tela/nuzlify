"""Save and restore Trainer.battle_order, for rolling back an ordering change.

`reorder_trainers_from_walkthrough.py` overwrites battle_order in place and
keeps no history, so a snapshot taken beforehand is the only way back.

Rows are keyed by (game, normalised name, Nth occurrence of that name) rather
than by id, because trainer ids are allocated per database and do not
correspond between environments. That makes a snapshot taken locally readable
against production and vice versa.

    python scripts/snapshot_battle_order.py --save before.json --games firered ruby
    python scripts/snapshot_battle_order.py --restore before.json           # dry run
    python scripts/snapshot_battle_order.py --restore before.json --commit
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src" / "backend"))

from db.database import engine  # noqa: E402
from sqlalchemy import text  # noqa: E402

ALL_GAMES = ["red", "yellow", "gold", "crystal", "ruby", "emerald", "firered",
             "diamond", "platinum", "heartgold", "black", "black-2", "x",
             "sun", "ultra-sun", "brilliant-diamond"]


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def keyed_rows(conn, game: str):
    """Rows of a game as {(name, occurrence): (id, battle_order)}, in order."""
    rows = conn.execute(text(
        "SELECT id, trainer_name, battle_order FROM trainer "
        "WHERE :g = ANY(game_names) ORDER BY battle_order"), {"g": game}).all()
    seen: dict[str, int] = defaultdict(int)
    out = {}
    for r in rows:
        n = norm(r.trainer_name)
        seen[n] += 1
        out["{}#{}".format(n, seen[n])] = (r.id, r.battle_order)
    return out


def do_save(path: Path, games: list[str]) -> int:
    snap = {}
    with engine.connect() as conn:
        for g in games:
            rows = keyed_rows(conn, g)
            if not rows:
                print("{:20s} no rows, skipped".format(g))
                continue
            snap[g] = {k: bo for k, (_id, bo) in rows.items()}
            print("{:20s} {} rows".format(g, len(rows)))
    path.write_text(json.dumps(snap, indent=1), encoding="utf-8")
    print("\nsaved {} games to {}".format(len(snap), path))
    return 0


def do_restore(path: Path, commit: bool) -> int:
    snap = json.loads(path.read_text(encoding="utf-8"))
    plans = []
    with engine.connect() as conn:
        for game, want in snap.items():
            have = keyed_rows(conn, game)

            missing = set(want) - set(have)
            extra = set(have) - set(want)
            # Rows added since the snapshot (e.g. walkthrough imports) have no
            # recorded position, so restoring would leave them nowhere sensible.
            if missing or extra:
                print("{:20s} SKIP: {} keys in snapshot but not in DB, "
                      "{} in DB but not in snapshot".format(game, len(missing), len(extra)))
                continue

            upd = [(have[k][0], bo) for k, bo in want.items() if have[k][1] != bo]
            plans.append((game, upd))
            print("{:20s} {} rows, {} to restore".format(game, len(have), len(upd)))

    total = sum(len(u) for _, u in plans)
    if not commit:
        print("\nDry run: {} rows would be restored. "
              "Re-run with --commit to apply.".format(total))
        return 0

    with engine.begin() as conn:
        for game, upd in plans:
            if upd:
                conn.execute(text("UPDATE trainer SET battle_order = :bo WHERE id = :id"),
                             [{"id": i, "bo": bo} for i, bo in upd])
    print("\nrestored {} rows across {} games".format(total, len(plans)))
    return 0


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--save", metavar="FILE")
    ap.add_argument("--restore", metavar="FILE")
    ap.add_argument("--games", nargs="*", default=ALL_GAMES)
    ap.add_argument("--commit", action="store_true")
    args = ap.parse_args()

    if bool(args.save) == bool(args.restore):
        ap.error("pass exactly one of --save or --restore")
    if args.save:
        return do_save(Path(args.save), args.games)
    return do_restore(Path(args.restore), args.commit)


if __name__ == "__main__":
    raise SystemExit(main())
