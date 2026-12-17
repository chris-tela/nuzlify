from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from dotenv import load_dotenv
import os

load_dotenv()

def _build_database_url() -> str:
    """Build database URL from environment variables.

    Prefers DATABASE_URL if set (production/Supabase).
    Falls back to individual vars (local development).
    """
    url = os.getenv("DATABASE_URL")
    if url:
        return url
    # Fallback: build from individual env vars (local dev)
    username = os.getenv("DATABASE_USERNAME", "postgres")
    password = os.getenv("DATABASE_PASSWORD", "")
    hostname = os.getenv("DATABASE_HOSTNAME", "localhost")
    port = os.getenv("DATABASE_PORT", "5432")
    name = os.getenv("DATABASE_NAME", "nuzlocketracker")
    return f"postgresql://{username}:{password}@{hostname}:{port}/{name}"

SQLALCHEMY_DATABASE_URL = _build_database_url()

# Production: use SSL + connection pooling. Dev: defaults are fine.
is_production = os.getenv("ENVIRONMENT") == "production"
engine_kwargs = {}
if is_production:
    engine_kwargs["pool_size"] = 5
    engine_kwargs["max_overflow"] = 10
    engine_kwargs["pool_pre_ping"] = True
    engine_kwargs["pool_timeout"] = 10
    # Recycling every 5 minutes re-opened each pooled connection (TLS handshake
    # plus pooler auth) about 5,800 times a day across 4 workers. pool_pre_ping
    # already replaces connections the pooler has dropped, so recycle rarely.
    engine_kwargs["pool_recycle"] = 1800
    # Supabase requires SSL; 5s connect timeout prevents hanging on bad creds
    engine_kwargs["connect_args"] = {"sslmode": "require", "connect_timeout": 5}

engine = create_engine(SQLALCHEMY_DATABASE_URL, **engine_kwargs)
Base = declarative_base()

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
