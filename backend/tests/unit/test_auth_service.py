from datetime import UTC, datetime, timedelta

import jwt
import pytest

from app.config import settings
from app.services.auth import (
    InvalidTokenError,
    create_access_token,
    decode_access_token,
    hash_password,
    user_id_from_token,
    verify_password,
)


def test_hash_and_verify_round_trip():
    hashed = hash_password("a-fine-password")
    assert verify_password("a-fine-password", hashed)
    assert not verify_password("another-password", hashed)


def test_verify_returns_false_for_passwords_over_72_bytes_instead_of_raising():
    hashed = hash_password("a-fine-password")
    assert verify_password("x" * 73, hashed) is False


def test_hash_refuses_passwords_over_72_bytes():
    with pytest.raises(ValueError):
        hash_password("é" * 37)  # 74 bytes


def test_token_round_trip_carries_the_subject():
    token = create_access_token(42, "alice", False, False)
    assert user_id_from_token(token) == 42
    assert decode_access_token(token)["username"] == "alice"


def test_non_integer_subject_is_an_invalid_token():
    token = jwt.encode(
        {"sub": "abc", "exp": datetime.now(UTC) + timedelta(hours=1)}, settings.jwt_secret_key, algorithm="HS256"
    )
    with pytest.raises(InvalidTokenError):
        user_id_from_token(token)


def test_tampered_token_is_invalid():
    token = create_access_token(1, "alice", False, False)
    with pytest.raises(InvalidTokenError):
        decode_access_token(token[:-2] + "xx")
