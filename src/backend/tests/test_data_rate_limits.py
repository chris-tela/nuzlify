"""The optional rate limit on public game-data endpoints (api/rate_limits.py)."""
from fastapi import FastAPI, Request
from fastapi.testclient import TestClient
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from backend.api import rate_limits


# Built once: slowapi registers limits per decorated function, so decorating
# again in each test would stack limits.
_app = FastAPI()
_app.state.limiter = rate_limits.data_limiter
_app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)


@_app.get("/data")
@rate_limits.data_read_limit
def _data(request: Request):
    return {"ok": True}


def _client() -> TestClient:
    rate_limits.data_limiter.reset()
    return TestClient(_app)


def test_off_by_default(monkeypatch):
    monkeypatch.delenv("DATA_RATE_LIMIT", raising=False)
    client = _client()
    assert all(client.get("/data").status_code == 200 for _ in range(20))


def test_limits_when_configured(monkeypatch):
    monkeypatch.setenv("DATA_RATE_LIMIT", "3/minute")
    client = _client()
    codes = [client.get("/data").status_code for _ in range(4)]
    assert codes == [200, 200, 200, 429]


def test_keys_on_forwarded_address_only_when_trusted(monkeypatch):
    monkeypatch.setenv("DATA_RATE_LIMIT", "1/minute")
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "1")
    client = _client()
    assert client.get("/data", headers={"X-Forwarded-For": "1.1.1.1"}).status_code == 200
    assert client.get("/data", headers={"X-Forwarded-For": "2.2.2.2, 10.0.0.1"}).status_code == 200
    assert client.get("/data", headers={"X-Forwarded-For": "1.1.1.1"}).status_code == 429

    monkeypatch.delenv("TRUST_PROXY_HEADERS")
    client = _client()
    assert client.get("/data", headers={"X-Forwarded-For": "3.3.3.3"}).status_code == 200
    # Without trust, the header is ignored and both requests share the peer address.
    assert client.get("/data", headers={"X-Forwarded-For": "4.4.4.4"}).status_code == 429


def _request(headers: dict[str, str], peer: str = "10.0.0.9"):
    from starlette.requests import Request

    scope = {
        "type": "http",
        "headers": [(k.lower().encode(), v.encode()) for k, v in headers.items()],
        "client": (peer, 1234),
    }
    return Request(scope)


def test_client_key_trusts_forwarded_address_only_with_the_edge_secret(monkeypatch):
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "1")
    monkeypatch.setenv("EDGE_SHARED_SECRET", "s3cret")
    forged = {"X-Forwarded-For": "1.1.1.1"}
    assert rate_limits.client_key(_request(forged)) == "10.0.0.9"
    assert rate_limits.client_key(_request({**forged, "x-nuzlify-edge-secret": "nope"})) == "10.0.0.9"
    assert rate_limits.client_key(_request({**forged, "x-nuzlify-edge-secret": "s3cret"})) == "1.1.1.1"


def test_client_key_prefers_vercels_own_header_through_the_edge(monkeypatch):
    # Railway's edge may replace X-Forwarded-For with Vercel's address.
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "1")
    monkeypatch.setenv("EDGE_SHARED_SECRET", "s3cret")
    through_edge = {
        "x-nuzlify-edge-secret": "s3cret",
        "X-Forwarded-For": "76.76.21.1",
        "x-vercel-forwarded-for": "1.1.1.1",
    }
    assert rate_limits.client_key(_request(through_edge)) == "1.1.1.1"
    # Without it, fall back to X-Forwarded-For.
    del through_edge["x-vercel-forwarded-for"]
    assert rate_limits.client_key(_request(through_edge)) == "76.76.21.1"
    # Sent directly (no secret), Vercel's header is as forgeable as any other.
    forged = {"x-vercel-forwarded-for": "2.2.2.2", "X-Forwarded-For": "3.3.3.3"}
    assert rate_limits.client_key(_request(forged)) == "10.0.0.9"


def test_client_key_ignores_vercels_header_without_the_edge_secret(monkeypatch):
    monkeypatch.delenv("EDGE_SHARED_SECRET", raising=False)
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "1")
    headers = {"x-vercel-forwarded-for": "2.2.2.2", "X-Forwarded-For": "1.1.1.1"}
    assert rate_limits.client_key(_request(headers)) == "1.1.1.1"


def test_client_key_unchanged_without_the_edge_secret(monkeypatch):
    monkeypatch.delenv("EDGE_SHARED_SECRET", raising=False)
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "1")
    assert rate_limits.client_key(_request({"X-Forwarded-For": "1.1.1.1, 10.0.0.1"})) == "1.1.1.1"
    assert rate_limits.client_key(_request({})) == "10.0.0.9"
    monkeypatch.delenv("TRUST_PROXY_HEADERS")
    assert rate_limits.client_key(_request({"X-Forwarded-For": "1.1.1.1"})) == "10.0.0.9"


def test_the_edge_secret_alone_does_not_trust_forwarded_addresses(monkeypatch):
    monkeypatch.delenv("TRUST_PROXY_HEADERS", raising=False)
    monkeypatch.setenv("EDGE_SHARED_SECRET", "s3cret")
    request = _request({"X-Forwarded-For": "1.1.1.1", "x-nuzlify-edge-secret": "s3cret"})
    assert rate_limits.client_key(request) == "10.0.0.9"


def test_require_edge(monkeypatch):
    from fastapi import HTTPException

    monkeypatch.delenv("EDGE_SHARED_SECRET", raising=False)
    rate_limits.require_edge(_request({}))  # off by default
    monkeypatch.setenv("EDGE_SHARED_SECRET", "s3cret")
    rate_limits.require_edge(_request({"x-nuzlify-edge-secret": "s3cret"}))
    for headers in ({}, {"x-nuzlify-edge-secret": ""}, {"x-nuzlify-edge-secret": "s3cret-and-more"}):
        try:
            rate_limits.require_edge(_request(headers))
        except HTTPException as exc:
            assert exc.status_code == 403
        else:
            raise AssertionError(f"accepted {headers}")


def test_rate_limit_ignores_forged_forwarded_for_without_the_edge_secret(monkeypatch):
    monkeypatch.setenv("DATA_RATE_LIMIT", "1/minute")
    monkeypatch.setenv("TRUST_PROXY_HEADERS", "1")
    monkeypatch.setenv("EDGE_SHARED_SECRET", "s3cret")
    client = _client()
    # A scraper rotating X-Forwarded-For straight at the API still shares one key.
    assert client.get("/data", headers={"X-Forwarded-For": "5.5.5.5"}).status_code == 200
    assert client.get("/data", headers={"X-Forwarded-For": "6.6.6.6"}).status_code == 429
    secret = {"x-nuzlify-edge-secret": "s3cret"}
    assert client.get("/data", headers={**secret, "X-Forwarded-For": "7.7.7.7"}).status_code == 200
