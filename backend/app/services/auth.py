from datetime import datetime, timedelta, timezone
from functools import lru_cache

import bcrypt
import jwt

from app.config import settings

# bcrypt only looks at the first 72 bytes and bcrypt >= 5 raises on longer input.
BCRYPT_MAX_PASSWORD_BYTES = 72

InvalidTokenError = jwt.InvalidTokenError


def password_fits_bcrypt(plain: str) -> bool:
    return len(plain.encode()) <= BCRYPT_MAX_PASSWORD_BYTES


def hash_password(plain: str) -> str:
    if not password_fits_bcrypt(plain):
        raise ValueError(f"password must be at most {BCRYPT_MAX_PASSWORD_BYTES} bytes")
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt(rounds=settings.bcrypt_rounds)).decode()


def verify_password(plain: str, hashed: str) -> bool:
    if not password_fits_bcrypt(plain):
        return False
    return bcrypt.checkpw(plain.encode(), hashed.encode())


@lru_cache(maxsize=1)
def _unusable_hash() -> str:
    return hash_password("unused-password-for-timing-equalisation")


def spend_password_verification_time() -> None:
    """Burn one bcrypt comparison so unknown usernames cost the same as known ones."""
    bcrypt.checkpw(b"x", _unusable_hash().encode())


def create_access_token(
    subject: int,
    username: str,
    is_admin: bool,
    must_change_password: bool,
) -> str:
    expire = datetime.now(timezone.utc) + timedelta(hours=settings.jwt_expire_hours)
    payload = {
        "sub": str(subject),
        "username": username,
        "is_admin": is_admin,
        "must_change_password": must_change_password,
        "exp": expire,
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict:
    """Raises ``InvalidTokenError`` on a malformed, forged or expired token."""
    return jwt.decode(
        token,
        settings.jwt_secret_key,
        algorithms=[settings.jwt_algorithm],
        options={"require": ["exp", "sub"]},
    )


def user_id_from_token(token: str) -> int:
    """Raises ``InvalidTokenError`` if the token is invalid or its subject is not an integer."""
    try:
        return int(decode_access_token(token)["sub"])
    except (KeyError, ValueError) as exc:
        raise InvalidTokenError("invalid subject") from exc
