# Initializes database tables

import sys
from pathlib import Path

# Running `python .../init_db.py` does not set a package context; match other
# backend scripts that live under src/backend with imports like `db.*`.
if __name__ == "__main__":
    _backend_root = Path(__file__).resolve().parent.parent
    if str(_backend_root) not in sys.path:
        sys.path.insert(0, str(_backend_root))

from sqlalchemy import text

from db.database import engine
from db.models import Base


Base.metadata.create_all(bind=engine)
print("Database tables created successfully!")
print("Available tables:")
for table in Base.metadata.tables.keys():
    print(f"  - {table}")

with engine.connect() as conn:
    conn.execute(text(
        "CREATE INDEX IF NOT EXISTS idx_all_pokemon_forms_gin "
        "ON all_pokemon USING gin((forms::jsonb))"
    ))
    conn.commit()
    print("GIN index on all_pokemon.forms created (or already exists).")
