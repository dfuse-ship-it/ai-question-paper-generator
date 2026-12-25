"""Security helpers for password hashing and JWT access tokens.

We use Python's built-in `hashlib.scrypt` for password hashing so we get a
strong, memory-hard hash with a unique random salt per user and zero fragile
native dependencies on newer Python versions.
"""

import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

import jwt

from app.core.config import get_settings

SCRYPT_N = 2**14
SCRYPT_R = 8
SCRYPT_P = 1
SCRYPT_DKLEN = 64


def hash_password(plain_password: str) -> str:
    """Hash a plain-text password using scrypt with a random 16-byte salt."""
    salt = secrets.token_bytes(16)
    derived_key = hashlib.scrypt(
        plain_password.encode("utf-8"),
        salt=salt,
        n=SCRYPT_N,
        r=SCRYPT_R,
        p=SCRYPT_P,
        dklen=SCRYPT_DKLEN,
    )
    return f"scrypt${SCRYPT_N}${SCRYPT_R}${SCRYPT_P}${salt.hex()}${derived_key.hex()}"


def verify_password(plain_password: str, stored_hash: str) -> bool:
    """Verify a plain-text password against a stored scrypt hash in constant time."""
    try:
        algorithm, n_str, r_str, p_str, salt_hex, hash_hex = stored_hash.split("$")
        if algorithm != "scrypt":
            return False
        salt = bytes.fromhex(salt_hex)
        expected_key = bytes.fromhex(hash_hex)
        computed_key = hashlib.scrypt(
            plain_password.encode("utf-8"),
            salt=salt,
            n=int(n_str),
            r=int(r_str),
            p=int(p_str),
            dklen=len(expected_key),
        )
        return hmac.compare_digest(computed_key, expected_key)
    except (ValueError, TypeError):
        return False


def create_access_token(user_id: int, role: str) -> str:
    """Create a signed JWT token containing the user's ID and role."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=settings.access_token_expire_minutes)
    payload: dict[str, Any] = {
        "sub": str(user_id),
        "role": role,
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT access token."""
    settings = get_settings()
    return jwt.decode(
        token,
        settings.jwt_secret_key,
        algorithms=[settings.jwt_algorithm],
    )
