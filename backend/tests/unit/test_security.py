"""Unit tests for password hashing, JWT creation/validation, and config security."""

from datetime import timedelta
import pytest
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.utils.exceptions import UnauthorizedError


def test_password_hashing_and_verification() -> None:
    raw = "S3cureP@ssword!"
    hashed = hash_password(raw)
    assert hashed != raw
    assert verify_password(raw, hashed) is True
    assert verify_password("WrongPassword", hashed) is False


def test_create_and_decode_access_token() -> None:
    token = create_access_token(subject="42", extra_claims={"is_admin": False})
    payload = decode_access_token(token)
    assert payload["sub"] == "42"
    assert payload["is_admin"] is False
    assert "exp" in payload


def test_expired_token_raises_unauthorized() -> None:
    token = create_access_token(
        subject="42",
        expires_delta=timedelta(seconds=-5),
    )
    with pytest.raises(UnauthorizedError):
        decode_access_token(token)


def test_invalid_token_raises_unauthorized() -> None:
    with pytest.raises(UnauthorizedError):
        decode_access_token("not.a.valid.jwt")
