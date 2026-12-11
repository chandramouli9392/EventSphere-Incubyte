"""Unit tests for Settings validation."""

import pytest
from pydantic import ValidationError
from app.core.config import Settings


def test_settings_rejects_placeholder_jwt_secret() -> None:
    with pytest.raises(ValidationError):
        Settings(
            DATABASE_URL="postgresql+psycopg://u:p@localhost:5432/db",
            JWT_SECRET_KEY="replace-with-a-strong-random-32-byte-secret-key",
        )


def test_settings_rejects_short_jwt_secret() -> None:
    with pytest.raises(ValidationError):
        Settings(
            DATABASE_URL="postgresql+psycopg://u:p@localhost:5432/db",
            JWT_SECRET_KEY="too-short",
        )


def test_settings_parses_cors_origins() -> None:
    s = Settings(
        DATABASE_URL="postgresql+psycopg://u:p@localhost:5432/db",
        JWT_SECRET_KEY="a-very-strong-secret-key-for-eventsphere",
        CORS_ORIGINS="http://localhost:5173, https://eventsphere.example.com",
    )
    assert s.cors_origins_list == [
        "http://localhost:5173",
        "https://eventsphere.example.com",
    ]
