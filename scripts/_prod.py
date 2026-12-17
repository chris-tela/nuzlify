"""Shared production connection helper for maintainer scripts that touch production.

The migrate_*_to_prod scripts live in the private nuzlify-data repository
and are copied into scripts/ by `sync_data.py pull`; a few public scripts (add_missing_items.py,
fix_gen7_totem_order.py) also use this helper behind a --prod flag.

The URL is resolved from the environment first, then from a gitignored .env,
and is never printed, logged or written anywhere. Callers get a connection;
they never get the string.

Guards:
  * port 6543 is refused. That is Supabase's transaction pooler, which cannot
    hold a multi-statement transaction, so a migration that must be all-or-
    nothing would silently commit in pieces.
  * sslmode is forced to require rather than trusted to the URL.
"""
from __future__ import annotations

import os
from pathlib import Path
from urllib.parse import urlsplit

import psycopg2

ROOT = Path(__file__).resolve().parents[1]
VAR = "PROD_DATABASE_URL"


def _url() -> str:
    url = os.environ.get(VAR)
    if not url:
        env = ROOT / ".env"
        if env.exists():
            for line in env.read_text(encoding="utf-8").splitlines():
                s = line.strip()
                if s.startswith("export "):
                    s = s[7:].strip()
                if s.startswith(VAR) and "=" in s:
                    url = s.split("=", 1)[1].strip().strip('"').strip("'")
    if not url:
        raise SystemExit(
            "{} is not set. Put the Supabase session-pooler connection string in\n"
            "the environment or in .env. This script refuses to guess.".format(VAR))
    if urlsplit(url).port == 6543:
        raise SystemExit(
            "ABORT: port 6543 is the transaction pooler and cannot hold a\n"
            "multi-statement transaction. Use the session pooler instead.")
    return url


def connect(readonly: bool = False):
    """A prod connection with SSL required. Caller owns the transaction."""
    conn = psycopg2.connect(_url(), sslmode="require", connect_timeout=30)
    if readonly:
        conn.set_session(readonly=True)
    return conn


def describe() -> str:
    """Non-sensitive identification of the target, safe to print."""
    u = urlsplit(_url())
    host = u.hostname or ""
    return "{}/{} via {}:{}".format(
        u.scheme, u.path.lstrip("/"), ".".join(host.split(".")[-3:]), u.port)
