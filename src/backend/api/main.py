"""FastAPI application for the Nuzlocke Tracker API."""
import sys
from pathlib import Path

# Ensure pokesave is importable. Append (don't insert) so we don't break api's ..db imports.
_backend_dir = Path(__file__).resolve().parents[1]
if str(_backend_dir) not in sys.path:
    sys.path.append(str(_backend_dir))

import os
import re
import time
import logging
import mimetypes
from fastapi import FastAPI, Request, Depends, Query
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from dotenv import load_dotenv
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)

load_dotenv()

mimetypes.init()
mimetypes.add_type("image/webp", ".webp")

from .routers import auth, users, game_files, pokemon, routes, gyms, versions, trainers, save_import, moves, abilities, items
from .dependencies import get_db
from .schemas import MoveSearchResult
from .move_search import search_moves_in_db
from .static_cache import cache_control_for_static_path

# Keyed by client IP.
limiter = Limiter(key_func=get_remote_address)

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
ENVIRONMENT = os.getenv("ENVIRONMENT", "development")

allowed_origins = [FRONTEND_URL]
if ENVIRONMENT == "development":
    allowed_origins.extend(["http://localhost:3000", "http://localhost:5173"])
allowed_origins_set = set(allowed_origins)

app = FastAPI(
    title="Nuzlocke Tracker API",
    description="API for Pokemon Nuzlocke Tracker application",
    version="2.3.1",
    redirect_slashes=False,
)


@app.on_event("startup")
def _verify_pokesave_parsers():
    """Log at startup whether the pokesave parsers import (shows up in Railway logs)."""
    try:
        from pokesave.parsers.gen3 import Gen3Parser
        Gen3Parser()
        logger.info("pokesave parsers OK (Gen3 loaded)")
    except ImportError as e:
        logger.warning(
            "pokesave parser load failed: %s. sys.path[:5]=%s",
            e, sys.path[:5],
        )


app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

class AppMiddleware:
    """Request logging, security headers, and CORS, including on static files.

    Written as plain ASGI rather than BaseHTTPMiddleware, which deadlocked the
    event loop under concurrent load. It sets CORS headers itself so the
    static file mounts get them as well.
    """
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        start_time = time.time()
        request = Request(scope)
        method = request.method
        path = request.url.path
        query_params = str(request.query_params) if request.query_params else ""
        full_path = f"{path}?{query_params}" if query_params else path

        logger.info(f"[REQUEST] {method} {full_path}")

        origin = None
        for header_name, header_value in scope.get("headers", []):
            if header_name == b"origin":
                origin = header_value.decode("latin-1")
                break

        if method == "OPTIONS" and origin and origin in allowed_origins_set:
            response_headers = [
                (b"access-control-allow-origin", origin.encode("latin-1")),
                (b"access-control-allow-credentials", b"true"),
                (b"access-control-allow-methods", b"GET, POST, PUT, PATCH, DELETE, OPTIONS"),
                (b"access-control-allow-headers", b"authorization, content-type, idempotency-key"),
                (b"access-control-max-age", b"600"),
                (b"content-length", b"0"),
            ]
            await send({"type": "http.response.start", "status": 200, "headers": response_headers})
            await send({"type": "http.response.body", "body": b""})
            return

        status_code = 500

        async def send_wrapper(message):
            nonlocal status_code
            if message["type"] == "http.response.start":
                status_code = message["status"]
                extra = [
                    (b"x-content-type-options", b"nosniff"),
                    (b"x-frame-options", b"DENY"),
                    (b"referrer-policy", b"strict-origin-when-cross-origin"),
                ]
                cache_control = cache_control_for_static_path(path, message["status"])
                if cache_control:
                    extra.append((b"cache-control", cache_control.encode("latin-1")))
                # Prevent API routes from being indexed
                if path.startswith("/api/"):
                    extra.append((b"x-robots-tag", b"noindex"))
                if origin and origin in allowed_origins_set:
                    extra.extend([
                        (b"access-control-allow-origin", origin.encode("latin-1")),
                        (b"access-control-allow-credentials", b"true"),
                    ])
                message = {**message, "headers": list(message.get("headers", [])) + extra}
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        finally:
            process_time = time.time() - start_time
            logger.info(f"[RESPONSE] {method} {full_path} - {status_code} ({process_time:.3f}s)")

app.add_middleware(AppMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
    # Lets the web app read how long to wait after a 429 when it calls the API cross-origin.
    expose_headers=["Retry-After"],
)

_BARE_API_RE = re.compile(r"^/api/[a-z-]+$")

class _NormalizeAPIPaths:
    """Internally append '/' to bare /api/<resource> paths so both
    /api/versions and /api/versions/ resolve without an external
    redirect that would leak the Railway origin."""
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http" and _BARE_API_RE.match(scope["path"]):
            scope = {**scope, "path": scope["path"] + "/"}
        await self.app(scope, receive, send)

app.add_middleware(_NormalizeAPIPaths)

# Railway health check — lightweight, no DB, no middleware overhead.
@app.get("/healthz")
async def healthz():
    return JSONResponse({"status": "ok"}, status_code=200)

@app.get("/healthz/db")
def healthz_db():
    """Checks DNS, TCP and a query against the database.

    The response only says which step failed; host, address and error details
    go to the server log, since this endpoint is public.
    """
    import socket
    import traceback as tb
    from sqlalchemy.engine.url import make_url

    logger.warning("[HEALTHZ/DB] endpoint reached")

    db_url = os.getenv("DATABASE_URL", "")
    if not db_url:
        logger.warning("[HEALTHZ/DB] DATABASE_URL not set!")
        return JSONResponse({"error": "DATABASE_URL not set"}, status_code=503)

    parsed = make_url(db_url)
    host = parsed.host or "unknown"
    port = parsed.port or 5432
    logger.warning(f"[HEALTHZ/DB] Target: {host}:{port} user={parsed.username} db={parsed.database}")

    # Step 1: DNS
    logger.warning(f"[HEALTHZ/DB] Step 1: DNS resolve {host} ...")
    t0 = time.time()
    try:
        addrs = socket.getaddrinfo(host, port, socket.AF_INET, socket.SOCK_STREAM)
        ip = addrs[0][4][0] if addrs else "none"
        ms = round((time.time() - t0) * 1000)
        logger.warning(f"[HEALTHZ/DB] Step 1 OK: {host} -> {ip} ({ms}ms)")
    except Exception as exc:
        ms = round((time.time() - t0) * 1000)
        logger.error(f"[HEALTHZ/DB] Step 1 FAILED after {ms}ms: {exc}")
        return JSONResponse({"status": "dns_fail"}, status_code=503)

    # Step 2: TCP
    logger.warning(f"[HEALTHZ/DB] Step 2: TCP connect {ip}:{port} ...")
    t0 = time.time()
    try:
        sock = socket.create_connection((ip, port), timeout=5)
        sock.close()
        ms = round((time.time() - t0) * 1000)
        logger.warning(f"[HEALTHZ/DB] Step 2 OK: TCP connected ({ms}ms)")
    except Exception as exc:
        ms = round((time.time() - t0) * 1000)
        logger.error(f"[HEALTHZ/DB] Step 2 FAILED after {ms}ms: {exc}")
        return JSONResponse({"status": "tcp_fail"}, status_code=503)

    # Step 3: psycopg2 (bypasses SQLAlchemy pool)
    logger.warning("[HEALTHZ/DB] Step 3: psycopg2 connect + SELECT 1 ...")
    t0 = time.time()
    try:
        import psycopg2
        conn = psycopg2.connect(
            host=host, port=port,
            user=parsed.username, password=parsed.password,
            dbname=parsed.database,
            sslmode="require", connect_timeout=5,
        )
        cur = conn.cursor()
        cur.execute("SELECT 1")
        cur.fetchone()
        cur.close()
        conn.close()
        ms = round((time.time() - t0) * 1000)
        logger.warning(f"[HEALTHZ/DB] Step 3 OK: query succeeded ({ms}ms)")
    except Exception as exc:
        ms = round((time.time() - t0) * 1000)
        err = "".join(tb.format_exception(type(exc), exc, exc.__traceback__))
        logger.error(f"[HEALTHZ/DB] Step 3 FAILED after {ms}ms:\n{err}")
        return JSONResponse({"status": "db_fail"}, status_code=503)

    logger.warning("[HEALTHZ/DB] all steps passed")
    return JSONResponse({"status": "ok"})

@app.get("/")
async def root():
    return {"message": "Nuzlocke Tracker API", "version": "2.3.1"}


# Private data (see private-data.txt) is copied in by scripts/sync_data.py
# before a build. Save import and route pages need it, so say so loudly when a
# production image was built without it.
_trainer_routes_dir = Path(__file__).resolve().parents[1] / "data" / "trainer_routes"
if os.getenv("ENVIRONMENT") == "production" and len(list(_trainer_routes_dir.glob("*.json"))) < 2:
    logger.error(
        "Only sample data found in %s. Production needs the full data: run "
        "`python scripts/sync_data.py pull` with NUZLIFY_DATA_DIR set before building.",
        _trainer_routes_dir,
    )

backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
assets_path = os.path.join(backend_dir, "assets")
if os.path.exists(assets_path):
    app.mount("/assets", StaticFiles(directory=assets_path), name="assets")

data_sprites_path = os.path.join(os.path.dirname(backend_dir), "data", "sprites")
if os.path.exists(data_sprites_path):
    app.mount("/data-sprites", StaticFiles(directory=data_sprites_path), name="data-sprites")

data_badges_path = os.path.join(os.path.dirname(backend_dir), "data", "badges")
if os.path.exists(data_badges_path):
    app.mount("/data-badges", StaticFiles(directory=data_badges_path), name="data-badges")

app.include_router(auth.router, prefix="/api/auth", tags=["authentication"])
app.include_router(users.router, prefix="/api/users", tags=["users"])
app.include_router(game_files.router, prefix="/api/game-files", tags=["game-files"])
app.include_router(save_import.router, prefix="/api/game-files", tags=["save-import"])
app.include_router(pokemon.router, prefix="/api/pokemon", tags=["pokemon"])
app.include_router(routes.router, prefix="/api/routes", tags=["routes"])
app.include_router(gyms.router, prefix="/api/gyms", tags=["gyms"])
app.include_router(versions.router, prefix="/api/versions", tags=["versions"])
app.include_router(moves.router, prefix="/api/moves", tags=["moves"])
app.include_router(abilities.router, prefix="/api/abilities", tags=["abilities"])
app.include_router(items.router, prefix="/api/items", tags=["items"])
app.include_router(trainers.router, prefix="/api/trainers", tags=["trainers"])


@app.get(
    "/api/trainers/moves/search",
    response_model=list[MoveSearchResult],
    tags=["moves"],
    include_in_schema=False,
)
def trainers_moves_search_alias(
    q: str = Query("", max_length=80),
    generation: int = Query(5, ge=1, le=9),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """Backward-compatible alias; prefer GET /api/moves/search."""
    return search_moves_in_db(db, q, generation, limit)

