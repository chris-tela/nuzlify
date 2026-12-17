"""Set up a local database with the public sample data.

Creates the tables (the same way as src/backend/db/init_db.py), then loads
sample-data/db/sample.sql: Pokémon, moves, abilities, items and types for all
generations (from PokeAPI), plus the routes, gyms and trainers of Pokémon Red,
Blue and Yellow in full, of every Generation 2 to 5 game up to its second gym,
and the important trainers and gyms of every other game (see
sample-data/README.md).

It reads the database settings from .env (see .env.example), like the backend.

    python scripts/dev_seed.py           # create tables and load the sample if the database is empty
    python scripts/dev_seed.py --reset   # drop every table first (deletes local accounts and game files too)
    python scripts/dev_seed.py --schema-only

Maintainers can load the full game data from the private repo instead:

    python scripts/dev_seed.py --reset --sql ../nuzlify-data/db-export/game-data-YYYY-MM-DD.sql.gz

--sql takes any data-only pg_dump (plain INSERTs or COPY blocks, optionally
gzipped). psql meta-commands such as \\restrict are skipped.
"""
from __future__ import annotations

import argparse
import gzip
import io
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "src" / "backend"
SAMPLE_SQL = ROOT / "sample-data" / "db" / "sample.sql"
sys.path.insert(0, str(BACKEND))

from dotenv import load_dotenv  # noqa: E402

load_dotenv(ROOT / ".env")
load_dotenv(BACKEND / ".env")

from sqlalchemy import inspect, text  # noqa: E402

from db.database import engine  # noqa: E402
from db.models import Base  # noqa: E402

# Tables in sample.sql whose id columns use a sequence.
SEQUENCED = {
    "ability": "id",
    "all_pokemon": "poke_id",
    "generation": "generation_id",
    "gym": "id",
    "item": "id",
    "move": "id",
    "route": "id",
    "trainer": "id",
    "type": "id",
    "version": "version_id",
}


def wait_for_database(seconds: int = 30) -> None:
    deadline = time.monotonic() + seconds
    while True:
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return
        except Exception as exc:  # noqa: BLE001 - any connection error means "not up yet"
            if time.monotonic() > deadline:
                sys.exit(f"Could not reach the database ({exc.__class__.__name__}). Is it running? "
                         "Try `docker compose up -d db`, and check DATABASE_* in .env.")
            time.sleep(1)


def create_tables(reset: bool) -> None:
    if reset:
        Base.metadata.drop_all(bind=engine)
        print("dropped all tables")
    Base.metadata.create_all(bind=engine)
    with engine.begin() as conn:
        conn.execute(text(
            "CREATE INDEX IF NOT EXISTS idx_all_pokemon_forms_gin "
            "ON all_pokemon USING gin((forms::jsonb))"
        ))
    print("tables ready")


def read_dump(path: Path) -> str:
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8") as fh:
        return fh.read()


def run_dump(cur, sql: str) -> None:
    """Execute a pg_dump script through psycopg2.

    Plain statements are batched and executed together; each COPY ... FROM
    stdin block is streamed with copy_expert. Lines starting with a backslash
    are psql meta-commands (\\restrict, \\connect, ...) and are skipped.
    """
    pending: list[str] = []

    def flush() -> None:
        body = "".join(pending)
        if any(ln.strip() and not ln.lstrip().startswith("--") for ln in body.splitlines()):
            cur.execute(body)
        pending.clear()

    lines = iter(sql.splitlines(keepends=True))
    for line in lines:
        if line.startswith("COPY ") and line.rstrip().endswith("FROM stdin;"):
            flush()
            rows = []
            for row in lines:
                if row.rstrip("\r\n") == "\\.":
                    break
                rows.append(row)
            cur.copy_expert(line.rstrip().rstrip(";"), io.StringIO("".join(rows)))
        elif line.startswith("\\"):
            continue
        else:
            pending.append(line)
    flush()


def load_data(sql_path: Path) -> None:
    with engine.connect() as conn:
        if conn.execute(text("SELECT count(*) FROM version")).scalar():
            print(f"game data already loaded; skipping {sql_path.name} (use --reset to start over)")
            return
    raw = engine.raw_connection()
    try:
        with raw.cursor() as cur:
            run_dump(cur, read_dump(sql_path))
            # search_path is cleared by the dump's header; restore it for this session.
            cur.execute("SET search_path TO public")
            for table, column in SEQUENCED.items():
                cur.execute(
                    f"SELECT setval(pg_get_serial_sequence('{table}', '{column}'), "
                    f"COALESCE((SELECT max({column}) FROM {table}), 0) + 1, false)"
                )
        raw.commit()
    finally:
        raw.close()
    with engine.connect() as conn:
        counts = {t: conn.execute(text(f"SELECT count(*) FROM {t}")).scalar()
                  for t in ("all_pokemon", "version", "route", "gym", "trainer")}
    print(f"loaded {sql_path.name}: " + ", ".join(f"{n} {t}" for t, n in counts.items()))


def main() -> None:
    parser = argparse.ArgumentParser(description="Create tables and load the sample data.")
    parser.add_argument("--reset", action="store_true",
                        help="drop every table first (deletes local accounts and game files)")
    parser.add_argument("--schema-only", action="store_true",
                        help="create the tables and load no data")
    parser.add_argument("--sql", type=Path, default=SAMPLE_SQL,
                        help="data-only pg_dump to load instead of the sample (.sql or .sql.gz)")
    args = parser.parse_args()
    if not args.schema_only and not args.sql.is_file():
        sys.exit(f"no such file: {args.sql}")
    wait_for_database()
    create_tables(args.reset)
    if "version" not in inspect(engine).get_table_names():
        sys.exit("table creation failed: no `version` table")
    if not args.schema_only:
        load_data(args.sql)


if __name__ == "__main__":
    main()
