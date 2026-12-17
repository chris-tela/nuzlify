"""
Tag version-exclusive trainer fights on an existing Trainer table.

Adds the version_filter column if it's missing, then sets it on the rows
trainer_versions.VERSION_EXCLUSIVE describes. Safe to re-run.

    python -m src.backend.backfill_trainer_versions            # dry run
    python -m src.backend.backfill_trainer_versions --apply    # write
"""
import sys
from pathlib import Path

if __name__ == "__main__":
    backend_dir = Path(__file__).resolve().parent
    for p in (backend_dir.parent.parent, backend_dir):
        if str(p) not in sys.path:
            sys.path.insert(0, str(p))

from sqlalchemy import text

from db.database import SessionLocal, engine
from db.models import Trainer
from trainer_versions import VERSION_EXCLUSIVE, version_filter_for


def backfill(apply: bool) -> None:
    print(f"Database: {engine.url.host}/{engine.url.database}")
    if apply:
        with engine.connect() as conn:
            conn.execute(text("ALTER TABLE trainer ADD COLUMN IF NOT EXISTS version_filter VARCHAR"))
            conn.commit()

    db = SessionLocal()
    try:
        changed = 0
        matched: set[tuple] = set()
        for pair in VERSION_EXCLUSIVE:
            # Only existing columns, so a dry run works before the column exists.
            rows = db.query(Trainer.id, Trainer.trainer_name, Trainer.location, Trainer.pokemon).filter(
                Trainer.game_names == list(pair)
            ).all()
            for row in rows:
                species = [p.get("name", "") for p in row.pokemon or [] if isinstance(p, dict)]
                version = version_filter_for(pair, row.trainer_name, row.location, species)
                if version is None:
                    continue
                matched.add((pair, row.trainer_name, row.location, version))
                print(f"  {version:<15} #{row.id} {row.trainer_name} @ {row.location}")
                if apply:
                    changed += db.query(Trainer).filter(
                        Trainer.id == row.id,
                        Trainer.version_filter.is_distinct_from(version),
                    ).update({Trainer.version_filter: version}, synchronize_session=False)
        for pair, entries in VERSION_EXCLUSIVE.items():
            for name, loc, _needs, version in entries:
                if not any(m[0] == pair and m[1] == name and m[2] == loc and m[3] == version for m in matched):
                    print(f"  no row: {version} {name} @ {loc}")
        if apply:
            db.commit()
            print(f"Updated {changed} rows.")
        else:
            print("Dry run; pass --apply to write.")
    finally:
        db.close()


if __name__ == "__main__":
    backfill(apply="--apply" in sys.argv)
