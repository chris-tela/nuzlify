"""The public health endpoints must not reveal infrastructure details."""
from fastapi.testclient import TestClient

from backend.api.main import app


def test_healthz():
    assert TestClient(app).get("/healthz").json()["status"] == "ok"


def test_healthz_db_reports_only_the_failed_step(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:secret@db-host.invalid:6543/nuzlify")
    response = TestClient(app).get("/healthz/db")
    assert response.status_code == 503
    assert response.json() == {"status": "dns_fail"}
    for detail in ("db-host", "6543", "user", "secret"):
        assert detail not in response.text


def test_debug_ping_is_gone():
    assert TestClient(app).get("/debug/ping").status_code == 404
