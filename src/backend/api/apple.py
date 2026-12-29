"""Sign in with Apple: checking identity tokens, and the refresh tokens Apple
requires us to revoke when someone deletes their account.
"""
import base64
import hashlib
import hmac
import time

import requests
from cryptography.fernet import Fernet, InvalidToken
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from jose import JWTError, jwt

from . import config

ISSUER = "https://appleid.apple.com"
KEYS_TTL_SECONDS = 60 * 60
# An unknown key id triggers a refetch, at most this often, so junk tokens can't make us hammer Apple.
KEYS_MIN_REFETCH_SECONDS = 60
TIMEOUT_SECONDS = 10


class AppleError(Exception):
    """Apple sign-in failed, or isn't configured."""


_keys: dict[str, dict] = {}
_keys_at = 0.0


def _fetch_keys() -> list[dict]:
    response = requests.get(f"{ISSUER}/auth/keys", timeout=TIMEOUT_SECONDS)
    response.raise_for_status()
    return response.json()["keys"]


def _key_for(kid: str) -> dict:
    global _keys, _keys_at
    age = time.time() - _keys_at
    if age > KEYS_TTL_SECONDS or (kid not in _keys and age > KEYS_MIN_REFETCH_SECONDS):
        try:
            _keys = {key["kid"]: key for key in _fetch_keys()}
            _keys_at = time.time()
        except (requests.RequestException, KeyError, ValueError) as e:
            raise AppleError("Could not load Apple's keys") from e
    if kid not in _keys:
        raise AppleError("Unknown signing key")
    return _keys[kid]


def verify_identity_token(token: str, nonce: str) -> dict:
    """Return the token's claims, or raise AppleError.

    The app gives Apple the SHA-256 of ``nonce`` and sends us the original.
    """
    if not config.APPLE_CLIENT_ID:
        raise AppleError("Apple sign-in is not configured")
    try:
        key = _key_for(jwt.get_unverified_header(token).get("kid", ""))
        claims = jwt.decode(
            token, key, algorithms=["RS256"], audience=config.APPLE_CLIENT_ID, issuer=ISSUER,
            # at_hash covers an access token we never receive here.
            options={"verify_at_hash": False, "require_exp": True, "require_aud": True, "require_iss": True},
        )
    except JWTError as e:
        raise AppleError("Invalid identity token") from e
    expected = hashlib.sha256(nonce.encode("utf-8")).hexdigest()
    if not hmac.compare_digest(str(claims.get("nonce") or "").encode("utf-8"), expected.encode("utf-8")):
        raise AppleError("Nonce mismatch")
    if not claims.get("sub"):
        raise AppleError("Identity token has no subject")
    return claims


def _client_secret() -> str:
    if not (config.APPLE_PRIVATE_KEY and config.APPLE_TEAM_ID and config.APPLE_KEY_ID and config.APPLE_CLIENT_ID):
        raise AppleError("Apple sign-in is not configured")
    now = int(time.time())
    return jwt.encode(
        {"iss": config.APPLE_TEAM_ID, "iat": now, "exp": now + 300, "aud": ISSUER, "sub": config.APPLE_CLIENT_ID},
        config.APPLE_PRIVATE_KEY.replace("\\n", "\n"), algorithm="ES256", headers={"kid": config.APPLE_KEY_ID},
    )


def _post(path: str, data: dict) -> requests.Response:
    body = {"client_id": config.APPLE_CLIENT_ID, "client_secret": _client_secret(), **data}
    try:
        response = requests.post(f"{ISSUER}{path}", data=body, timeout=TIMEOUT_SECONDS)
        response.raise_for_status()
        return response
    except requests.RequestException as e:
        raise AppleError(f"Apple refused {path}") from e


def exchange_code(code: str) -> tuple[str, str]:
    """Trade a single-use authorization code for (refresh token, Apple user id)."""
    try:
        body = _post("/auth/token", {"code": code, "grant_type": "authorization_code"}).json()
        # Straight from Apple over TLS, so its signature needs no second check.
        return body["refresh_token"], jwt.get_unverified_claims(body["id_token"])["sub"]
    except (KeyError, ValueError, JWTError) as e:
        raise AppleError("Unexpected reply from Apple") from e


def revoke(refresh_token: str) -> None:
    _post("/auth/revoke", {"token": refresh_token, "token_type_hint": "refresh_token"})


def _cipher() -> Fernet:
    key = HKDF(algorithm=hashes.SHA256(), length=32, salt=None, info=b"nuzlify apple refresh token").derive(
        config.SECRET_KEY.encode("utf-8"))
    return Fernet(base64.urlsafe_b64encode(key))


def encrypt_token(token: str) -> str:
    return _cipher().encrypt(token.encode("utf-8")).decode("ascii")


def decrypt_token(stored: str) -> str:
    try:
        return _cipher().decrypt(stored.encode("ascii")).decode("utf-8")
    except InvalidToken as e:
        raise AppleError("Stored token can't be read (was SECRET_KEY changed?)") from e
