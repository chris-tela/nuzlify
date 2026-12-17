"""Optional per-client rate limits on the public game-data endpoints.

Trainer rosters, routes and gyms are served without sign-in, so one request per
game is enough to copy a whole dataset. These limits make bulk copying slower
without getting in the way of a normal session.

They are OFF unless DATA_RATE_LIMIT is set (for example "120/minute"), because
a limit keyed on the wrong address would throttle every player at once: behind
Vercel's /api rewrite and Railway's proxy, the TCP peer is the proxy, not the
player. Set TRUST_PROXY_HEADERS=1 only where those proxies set
X-Forwarded-For, so the limit keys on the player's own address.

The API host is also reachable directly, where anyone can send their own
X-Forwarded-For. Setting EDGE_SHARED_SECRET closes that gap: Vercel adds the
secret to every request it forwards (a `routes` transform in
src/frontend/vercel.json), and then

* client_key() only trusts X-Forwarded-For on requests carrying the secret, and
* require_edge() turns away data requests that lack it with a 403.

Rejecting is the safer of the two choices. Keyed on the direct peer instead, a
request that skipped Vercel would share one key with every other such request
(the peer is Railway's proxy), so one scraper could exhaust it for everyone else
reaching the API directly. With the 403 nothing reaches the data around Vercel.

The per-minute limit (DATA_RATE_LIMIT) and the daily game cap
(api/daily_game_cap.py) both key on client_key().
"""
from __future__ import annotations

import hmac
import os

from fastapi import HTTPException, status
from slowapi import Limiter
from slowapi.util import get_remote_address
from starlette.requests import Request

# Set by Vercel on requests it forwards to the API (see src/frontend/vercel.json).
EDGE_SECRET_HEADER = "x-nuzlify-edge-secret"


def _edge_secret() -> str:
    return os.environ.get("EDGE_SHARED_SECRET", "")


def came_through_edge(request: Request) -> bool:
    """True when the edge check is off, or the request carries the shared secret."""
    secret = _edge_secret()
    if not secret:
        return True
    supplied = request.headers.get(EDGE_SECRET_HEADER, "")
    return hmac.compare_digest(supplied.encode("utf-8"), secret.encode("utf-8"))


def require_edge(request: Request) -> None:
    """403 for a data request that did not come through Vercel (when EDGE_SHARED_SECRET is set)."""
    if not came_through_edge(request):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Game data is only served through nuzlify.com.",
        )


def _first_address(value: str) -> str:
    return value.split(",")[0].strip()


def client_key(request: Request) -> str:
    if os.environ.get("TRUST_PROXY_HEADERS") == "1" and came_through_edge(request):
        # Railway's edge may overwrite X-Forwarded-For with Vercel's own address,
        # but it has no reason to touch x-vercel-forwarded-for. Prefer that one,
        # only once the secret proves Vercel set it (anyone can send it directly).
        if _edge_secret():
            vercel = _first_address(request.headers.get("x-vercel-forwarded-for", ""))
            if vercel:
                return vercel
        first = _first_address(request.headers.get("x-forwarded-for", ""))
        if first:
            return first
    return get_remote_address(request)


def _limit() -> str:
    return os.environ.get("DATA_RATE_LIMIT") or "1/second"


def _disabled() -> bool:
    return not os.environ.get("DATA_RATE_LIMIT")


data_limiter = Limiter(key_func=client_key)

# Decorator for read-only game-data endpoints. The endpoint must take
# `request: Request` as a parameter (slowapi needs it).
data_read_limit = data_limiter.limit(_limit, exempt_when=_disabled)
