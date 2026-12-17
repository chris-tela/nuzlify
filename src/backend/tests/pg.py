"""A throwaway Postgres database for tests that need real tables.

Most backend tests need no database. The few that do (the rom hack loader)
use ``scratch_database()``: it creates a new database on the server named by
NUZLIFY_TEST_DATABASE_URL, creates the tables and loads the public sample data
(sample-data/db/sample.sql: every Pokémon, move and type, plus a slice of
Red/Blue), and drops the database afterwards. Your own databases are never
touched. The server must be on localhost.

    NUZLIFY_TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres pytest ...

Without the variable those tests are skipped.
"""
from __future__ import annotations

import os
import sys
import uuid
from contextlib import contextmanager
from pathlib import Path

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

REPO = Path(__file__).resolve().parents[3]
ENV_VAR = "NUZLIFY_TEST_DATABASE_URL"


def unavailable_reason() -> str | None:
    url = os.environ.get(ENV_VAR)
    if not url:
        return f"set {ENV_VAR} to a local Postgres server to run database tests"
    if make_url(url).host not in ("localhost", "127.0.0.1", "::1"):
        return f"{ENV_VAR} must point at localhost"
    return None


@contextmanager
def scratch_database(load_sample: bool = True):
    """Yield an engine for a new database with the tables (and sample data)."""
    server = make_url(os.environ[ENV_VAR])
    name = f"nuzlify_test_{uuid.uuid4().hex[:10]}"
    admin = create_engine(server, isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        conn.execute(text(f'CREATE DATABASE "{name}"'))
    engine = create_engine(server.set(database=name))
    try:
        sys.path.insert(0, str(REPO / "scripts"))
        import dev_seed
        from db.models import Base

        Base.metadata.create_all(bind=engine)
        if load_sample:
            raw = engine.raw_connection()
            try:
                with raw.cursor() as cur:
                    dev_seed.run_dump(cur, dev_seed.read_dump(dev_seed.SAMPLE_SQL))
                    cur.execute("SET search_path TO public")
                    for table, column in dev_seed.SEQUENCED.items():
                        cur.execute(
                            f"SELECT setval(pg_get_serial_sequence('{table}', '{column}'), "
                            f"COALESCE((SELECT max({column}) FROM {table}), 0) + 1, false)"
                        )
                raw.commit()
            finally:
                raw.close()
        yield engine
    finally:
        engine.dispose()
        with admin.connect() as conn:
            conn.execute(text(f'DROP DATABASE IF EXISTS "{name}" WITH (FORCE)'))
        admin.dispose()
