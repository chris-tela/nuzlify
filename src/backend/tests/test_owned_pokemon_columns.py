"""Save-import columns on owned_pokemon and game_files."""
import pytest

from db import migrations_offline
from db.models import GameFiles, OwnedPokemon

NEW_POKEMON_COLUMNS = {
    "save_key": "VARCHAR",
    "met_location_id": "INTEGER",
    "egg_location_id": "INTEGER",
    "origin_kind": "VARCHAR",
    "route_source": "VARCHAR",
    "save_storage": "VARCHAR",
    "save_box": "INTEGER",
    "save_slot": "INTEGER",
}


@pytest.mark.parametrize("column", NEW_POKEMON_COLUMNS)
def test_owned_pokemon_column_exists_and_is_nullable(column):
    col = OwnedPokemon.__table__.columns[column]
    assert col.nullable


def test_game_files_has_no_death_boxes_column():
    """Death boxes are chosen per import, not stored (spec 2026-11-12)."""
    assert "death_boxes" not in GameFiles.__table__.columns


@pytest.mark.parametrize("column,sql_type", NEW_POKEMON_COLUMNS.items())
def test_ddl_adds_each_column_idempotently(column, sql_type):
    stmt = f"ALTER TABLE owned_pokemon ADD COLUMN IF NOT EXISTS {column} {sql_type}"
    assert stmt in migrations_offline.DDL


def test_ddl_death_boxes_and_index():
    assert "ALTER TABLE game_files DROP COLUMN IF EXISTS death_boxes" in migrations_offline.DDL
    assert ("CREATE INDEX IF NOT EXISTS ix_owned_pokemon_save_key "
            "ON owned_pokemon (game_file_id, save_key)") in migrations_offline.DDL


def test_game_files_last_save_progress_column():
    assert GameFiles.__table__.columns["last_save_progress"].nullable
    assert "ALTER TABLE game_files ADD COLUMN IF NOT EXISTS last_save_progress JSON" in migrations_offline.DDL
