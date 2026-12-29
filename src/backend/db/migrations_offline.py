"""Additive, idempotent DDL for offline mode (Phase 3).

Run once per environment:  python -m db.migrations_offline
Safe to re-run: every statement uses IF [NOT] EXISTS. create_all() handles the
new processed_operations table; ALTERs handle columns on existing tables."""
import sys
from pathlib import Path

if __name__ == "__main__":
    _backend_root = Path(__file__).resolve().parent.parent
    if str(_backend_root) not in sys.path:
        sys.path.insert(0, str(_backend_root))

from sqlalchemy import text
from db.database import engine
from db.models import Base

DDL = [
    "ALTER TABLE owned_pokemon ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now()",
    "ALTER TABLE game_files   ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now()",
    "ALTER TABLE owned_pokemon ADD COLUMN IF NOT EXISTS held_item VARCHAR",
    "ALTER TABLE game_files ADD COLUMN IF NOT EXISTS romhack_variant VARCHAR",
    "ALTER TABLE trainer ADD COLUMN IF NOT EXISTS is_rematch BOOLEAN NOT NULL DEFAULT false",
    "ALTER TABLE game_files ADD COLUMN IF NOT EXISTS notes TEXT",
    # Save import: identity, origin and route mapping
    "ALTER TABLE owned_pokemon ADD COLUMN IF NOT EXISTS save_key VARCHAR",
    "ALTER TABLE owned_pokemon ADD COLUMN IF NOT EXISTS met_location_id INTEGER",
    "ALTER TABLE owned_pokemon ADD COLUMN IF NOT EXISTS egg_location_id INTEGER",
    "ALTER TABLE owned_pokemon ADD COLUMN IF NOT EXISTS origin_kind VARCHAR",
    "ALTER TABLE owned_pokemon ADD COLUMN IF NOT EXISTS route_source VARCHAR",
    "ALTER TABLE owned_pokemon ADD COLUMN IF NOT EXISTS save_storage VARCHAR",
    "ALTER TABLE owned_pokemon ADD COLUMN IF NOT EXISTS save_box INTEGER",
    "ALTER TABLE owned_pokemon ADD COLUMN IF NOT EXISTS save_slot INTEGER",
    "ALTER TABLE game_files DROP COLUMN IF EXISTS death_boxes",
    "ALTER TABLE game_files ADD COLUMN IF NOT EXISTS last_save_progress JSON",
    "CREATE INDEX IF NOT EXISTS ix_owned_pokemon_save_key ON owned_pokemon (game_file_id, save_key)",
    # Trainer version filter (see trainer_versions.py)
    "ALTER TABLE trainer ADD COLUMN IF NOT EXISTS version_filter VARCHAR",
    # Level-cap boss flag (Run & Bun), shown alongside the importance reason
    "ALTER TABLE trainer ADD COLUMN IF NOT EXISTS is_boss BOOLEAN NOT NULL DEFAULT false",
    # Usage dates. The default is set separately so existing rows stay null
    # instead of being stamped with the migration date.
    'ALTER TABLE "user" ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ',
    'ALTER TABLE "user" ALTER COLUMN created_at SET DEFAULT now()',
    'ALTER TABLE "user" ADD COLUMN IF NOT EXISTS upgraded_at TIMESTAMPTZ',
    "ALTER TABLE game_files ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ",
    "ALTER TABLE game_files ALTER COLUMN created_at SET DEFAULT now()",
    # create_all() makes the table; no policies, so only the backend can read it.
    "ALTER TABLE user_activity_days ENABLE ROW LEVEL SECURITY",
    # Sign in with Apple (api/apple.py)
    'ALTER TABLE "user" ADD COLUMN IF NOT EXISTS apple_refresh_token TEXT',
]

if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)  # creates processed_operations if missing
    with engine.connect() as conn:
        for stmt in DDL:
            conn.execute(text(stmt))
        conn.commit()
    print("Offline migration applied.")
