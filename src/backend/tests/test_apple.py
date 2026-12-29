"""Checks on Apple identity tokens (api/apple.py). No network and no database."""
import hashlib
import time

import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from jose import jwk, jwt

from backend.api import apple, config

NONCE = "raw-nonce-from-the-app"


def _pem(key):
    return key.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()).decode()


@pytest.fixture(scope="module")
def keys():
    return [_pem(rsa.generate_private_key(public_exponent=65537, key_size=2048)) for _ in range(2)]


@pytest.fixture(autouse=True)
def setup(monkeypatch, keys):
    monkeypatch.setattr(config, "APPLE_CLIENT_ID", "com.nuzlify.app")
    public = jwk.construct(keys[0], "RS256").public_key().to_dict()
    public = {k: v.decode() if isinstance(v, bytes) else v for k, v in public.items()}
    monkeypatch.setattr(apple, "_fetch_keys", lambda: [{**public, "kid": "k1"}])
    monkeypatch.setattr(apple, "_keys", {})
    monkeypatch.setattr(apple, "_keys_at", 0.0)


def token(key, kid="k1", alg="RS256", **overrides):
    claims = {
        "iss": "https://appleid.apple.com", "aud": "com.nuzlify.app", "sub": "apple-1",
        "exp": int(time.time()) + 600, "nonce": hashlib.sha256(NONCE.encode()).hexdigest(),
        "at_hash": "present-but-unused", **overrides,
    }
    return jwt.encode(claims, key, algorithm=alg, headers={"kid": kid})


def test_a_good_token_is_accepted(keys):
    assert apple.verify_identity_token(token(keys[0]), NONCE)["sub"] == "apple-1"


@pytest.mark.parametrize("overrides", [
    {"iss": "https://evil.example"},
    {"aud": "com.other.app"},
    {"exp": 1},
    {"nonce": "someone-elses"},
    {"nonce": None},
    {"sub": ""},
])
def test_bad_claims_are_refused(keys, overrides):
    with pytest.raises(apple.AppleError):
        apple.verify_identity_token(token(keys[0], **overrides), NONCE)


def test_wrong_signature_unknown_key_and_other_algorithms_are_refused(keys):
    for bad in (token(keys[1]), token(keys[0], kid="k2"), token("secret", alg="HS256"), "not-a-token"):
        with pytest.raises(apple.AppleError):
            apple.verify_identity_token(bad, NONCE)


def test_unconfigured_is_refused(keys, monkeypatch):
    monkeypatch.setattr(config, "APPLE_CLIENT_ID", None)
    with pytest.raises(apple.AppleError):
        apple.verify_identity_token(token(keys[0]), NONCE)


def test_client_secret_is_signed_the_way_apple_asks(monkeypatch):
    key = ec.generate_private_key(ec.SECP256R1())
    # Hosting dashboards often store the key on one line with literal \n.
    monkeypatch.setattr(config, "APPLE_PRIVATE_KEY", _pem(key).replace("\n", "\\n"))
    monkeypatch.setattr(config, "APPLE_TEAM_ID", "TEAM")
    monkeypatch.setattr(config, "APPLE_KEY_ID", "KEY")
    public = key.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo).decode()
    secret = apple._client_secret()
    claims = jwt.decode(secret, public, algorithms=["ES256"], audience="https://appleid.apple.com")
    assert (claims["iss"], claims["sub"]) == ("TEAM", "com.nuzlify.app")
    assert jwt.get_unverified_header(secret)["kid"] == "KEY"
