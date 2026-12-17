"""Move the Gen 7 Totem battles to their trials, in an existing database.

Sun/Moon and Ultra Sun/Ultra Moon keep every Totem in one block at the end of
the trainer order, after the postgame, so the trials cannot serve as "after
trial N" progress checkpoints. src/backend/gen7_totem_order.py says where each
one belongs; this applies that to the current ordering.

A pure permutation of battle_order within each pair: the pair's existing set of
values is reassigned in the new order. No row is inserted, deleted or otherwise
changed, so ids and every gym.trainer_id link survive.

Safety:
  * Dry run by default; --commit writes.
  * Local database by default; --prod targets production via scripts/_prod.py.
  * One transaction for both pairs. Before committing it re-reads the result
    and rolls back unless, for every game, the trial checkpoints ascend, the
    set of battle_order values is unchanged, and (where gym rows exist) the
    linked gym battles come out in gym_number order.
  * Idempotent: a second run finds nothing to move.
  * Saves {id: old battle_order} to backups/ before writing; --restore FILE
    puts it back.

    python scripts/fix_gen7_totem_order.py                    # dry run, local
    python scripts/fix_gen7_totem_order.py --commit           # apply, local
    python scripts/fix_gen7_totem_order.py --prod             # dry run, production
    python scripts/fix_gen7_totem_order.py --prod --commit
    python scripts/fix_gen7_totem_order.py [--prod] --restore backups/FILE --commit
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import namedtuple
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src" / "backend"))
sys.path.insert(0, str(ROOT / "scripts"))

import gen7_totem_order as g7  # noqa: E402

PAIRS = {"sm": ["sun", "moon"], "usum": ["ultra-sun", "ultra-moon"]}
BACKUPS = ROOT / "backups"
Row = namedtuple("Row", "id trainer_name location battle_order")


def connect(prod: bool):
    if prod:
        from _prod import connect as prod_connect, describe
        return prod_connect(), describe()
    from db.database import engine, SQLALCHEMY_DATABASE_URL
    return engine.raw_connection(), SQLALCHEMY_DATABASE_URL.split("@")[-1]


def fetch_pair(cur, games: list[str]) -> list[Row]:
    cur.execute(
        "SELECT id, trainer_name, location, battle_order FROM trainer "
        "WHERE game_names && %s::varchar[] ORDER BY battle_order, id", (games,))
    return [Row(*r) for r in cur.fetchall()]


def fetch_game(cur, game: str) -> list[Row]:
    cur.execute(
        "SELECT id, trainer_name, location, battle_order FROM trainer "
        "WHERE %s = ANY(game_names) ORDER BY battle_order, id", (game,))
    return [Row(*r) for r in cur.fetchall()]


def plan_pair(cur, pair: str) -> tuple[list[tuple[int, int, int]], str | None]:
    """[(id, old, new)] for one pair, or a reason it cannot be planned."""
    rows = fetch_pair(cur, PAIRS[pair])
    if not rows:
        return [], "no rows"
    values = [r.battle_order for r in rows]
    if len(set(values)) != len(values):
        return [], "battle_order is not unique across the pair"
    try:
        ordered = g7.place_totems(rows, pair)
    except ValueError as exc:
        return [], str(exc)
    return [(r.id, r.battle_order, new)
            for r, new in zip(ordered, values) if r.battle_order != new], None


def gym_order(cur, game: str) -> list[tuple[int, int]] | None:
    cur.execute(
        "SELECT DISTINCT ON (g.gym_number::int) g.gym_number::int, t.battle_order "
        "FROM gym g JOIN trainer t ON t.id = g.trainer_id "
        "WHERE g.game_name = %s ORDER BY g.gym_number::int, g.id", (game,))
    rows = cur.fetchall()
    return rows or None


def verify(cur, before_values: dict[str, list[int]]) -> list[str]:
    failures = []
    for pair, games in PAIRS.items():
        rows = fetch_pair(cur, games)
        if sorted(r.battle_order for r in rows) != before_values[pair]:
            failures.append(f"{pair}: battle_order values changed")
        for game in games:
            game_rows = fetch_game(cur, game)
            if not g7.checkpoints_ascend(game_rows, pair):
                failures.append(f"{game}: checkpoints {g7.checkpoint_positions(game_rows, pair)}")
            gyms = gym_order(cur, game)
            if gyms is not None:
                orders = [bo for _, bo in gyms]
                if orders != sorted(orders):
                    failures.append(f"{game}: gym battles out of order {gyms}")
    cur.execute("SELECT count(*) FROM gym g LEFT JOIN trainer t ON t.id = g.trainer_id "
                "WHERE g.trainer_id IS NOT NULL AND t.id IS NULL")
    dangling = cur.fetchone()[0]
    if dangling:
        failures.append(f"{dangling} dangling gym links")
    return failures


def restore(conn, path: Path, commit: bool) -> int:
    snap = {int(k): v for k, v in json.loads(path.read_text(encoding="utf-8")).items()}
    with conn.cursor() as cur:
        cur.execute("SELECT id, battle_order FROM trainer WHERE id = ANY(%s)", (list(snap),))
        have = dict(cur.fetchall())
        if set(have) != set(snap):
            print(f"ABORT: {len(set(snap) - set(have))} snapshot ids are not in this database")
            return 1
        upd = [(bo, i) for i, bo in snap.items() if have[i] != bo]
        print(f"{len(upd)} rows to restore")
        if not commit:
            print("Dry run. Re-run with --commit to apply.")
            return 0
        cur.executemany("UPDATE trainer SET battle_order = %s WHERE id = %s", upd)
    conn.commit()
    print("restored")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--prod", action="store_true", help="target production")
    ap.add_argument("--commit", action="store_true", help="write (default: dry run)")
    ap.add_argument("--restore", metavar="FILE", help="put a saved snapshot back")
    args = ap.parse_args()

    conn, target = connect(args.prod)
    print(f"target: {target}")
    print(f"mode:   {'COMMIT' if args.commit else 'dry run'}\n")
    try:
        if args.restore:
            return restore(conn, Path(args.restore), args.commit)

        plans: dict[str, list[tuple[int, int, int]]] = {}
        before_values: dict[str, list[int]] = {}
        with conn.cursor() as cur:
            for pair, games in PAIRS.items():
                upd, problem = plan_pair(cur, pair)
                if problem:
                    print(f"ABORT {pair}: {problem}")
                    return 1
                plans[pair] = upd
                before_values[pair] = sorted(r.battle_order for r in fetch_pair(cur, games))
                print(f"{pair:5s} rows={len(before_values[pair]):4d} moving={len(upd)}")

        total = sum(len(u) for u in plans.values())
        if not total:
            print("\nNothing to do: every Totem is already at its trial.")
            return 0
        if not args.commit:
            print(f"\nDry run: {total} rows would move. Re-run with --commit to apply.")
            return 0

        BACKUPS.mkdir(exist_ok=True)
        stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        snap_path = BACKUPS / f"gen7_totem_order_before_{'prod' if args.prod else 'local'}_{stamp}.json"
        snap_path.write_text(json.dumps(
            {i: old for upd in plans.values() for i, old, _ in upd}, indent=1), encoding="utf-8")
        print(f"\nsnapshot: {snap_path.relative_to(ROOT)}")

        with conn.cursor() as cur:
            # Values are swapped within one set, so a unique constraint would
            # trip mid-update; there is none on battle_order, but park the rows
            # on negatives first anyway so the swap is order-independent.
            for upd in plans.values():
                cur.executemany("UPDATE trainer SET battle_order = %s WHERE id = %s",
                                [(-new, i) for i, _, new in upd])
                cur.executemany("UPDATE trainer SET battle_order = %s WHERE id = %s",
                                [(new, i) for i, _, new in upd])
            failures = verify(cur, before_values)

        if failures:
            conn.rollback()
            print("\nROLLED BACK:")
            for f in failures:
                print(f"  {f}")
            return 1

        conn.commit()
        print(f"committed: {total} rows moved; checkpoints ascend for all four games")
        print(f"rollback:  python scripts/fix_gen7_totem_order.py"
              f"{' --prod' if args.prod else ''} --restore {snap_path.relative_to(ROOT)} --commit")
        return 0
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
