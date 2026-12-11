"""Password hashing, JWT signing/verification, and CSRF token utilities."""

from datetime import datetime, timedelta, timezone
import secrets
from typing import Any
import uuid

import jwt
from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher

from app.config import get_settings


_password_hasher = PasswordHash((Argon2Hasher(),))

ACCESS_COOKIE_NAME = "femsense_access_token"
CSRF_COOKIE_NAME = "femsense_csrf_token"


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using Argon2."""
    return _password_hasher.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against an Argon2 hash."""
    try:
        return _password_hasher.verify(plain_password, hashed_password)
    except Exception:
        return False


def generate_csrf_token() -> str:
    """Return a cryptographically random CSRF token."""
    return secrets.token_urlsafe(32)


def _get_signing_key() -> str:
    settings = get_settings()
    key = settings.JWT_SECRET_KEY.strip()
    if len(key) < 32:
        raise RuntimeError(
            "JWT_SECRET_KEY is missing or shorter than 32 characters. "
            "Run backend/scripts/generate_jwt_secret.py to configure backend/.env."
        )
    return key


def create_access_token(
    subject_id: int,
    role: str,
    expires_minutes: int | None = None,
) -> tuple[str, str, datetime]:
    """Create a signed JWT and return (token, jti, expires_at_utc)."""
    settings = get_settings()
    ttl = expires_minutes or settings.ACCESS_TOKEN_EXPIRE_MINUTES
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=ttl)
    jti = str(uuid.uuid4())
    payload: dict[str, Any] = {
        "sub": str(subject_id),
        "role": role,
        "jti": jti,
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
    }
    token = jwt.encode(payload, _get_signing_key(), algorithm=settings.JWT_ALGORITHM)
    return token, jti, expires_at.replace(tzinfo=None)


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate a signed JWT."""
    settings = get_settings()
    return jwt.decode(
        token,
        _get_signing_key(),
        algorithms=[settings.JWT_ALGORITHM],
        options={"require": ["sub", "role", "jti", "exp"]},
    )
