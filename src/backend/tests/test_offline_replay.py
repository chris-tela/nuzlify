"""What the web app's offline mode needs from the server."""
import asyncio
import time
from datetime import datetime
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from jose import jwt

from backend.api import config
from backend.api.main import allowed_origins, app
from backend.api.routers.auth import refresh_token


def test_cross_origin_catches_may_send_their_request_id():
    """Without this the browser blocks the catch before it is sent."""
    response = TestClient(app).options("/api/pokemon/1/create", headers={
        "Origin": allowed_origins[0],
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization,content-type,idempotency-key",
    })
    assert response.status_code == 200
    assert "idempotency-key" in response.headers["access-control-allow-headers"].lower()


@pytest.mark.parametrize("is_guest, days", [(True, 365), (False, config.ACCESS_TOKEN_EXPIRE_MINUTES / 1440)])
def test_refreshing_keeps_the_accounts_own_expiry(is_guest, days):
    user = SimpleNamespace(id=1, username="ash", email=None, is_guest=is_guest, created_at=datetime.now())
    token = asyncio.run(refresh_token(user=user)).access_token
    claims = jwt.decode(token, config.SECRET_KEY, algorithms=[config.ALGORITHM])
    assert (claims["exp"] - time.time()) / 86400 == pytest.approx(days, abs=0.1)
