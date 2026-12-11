"""Pydantic schemas for Event management."""

from datetime import datetime, timezone
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator


def _ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


class EventCreate(BaseModel):
    """Payload to create a new event (Admin only)."""

    event_code: str = Field(..., min_length=2, max_length=64)
    name: str = Field(..., min_length=2, max_length=200)
    venue: str = Field(..., min_length=2, max_length=200)
    category: str = Field(..., min_length=2, max_length=80)
    event_datetime: datetime
    ticket_price: Decimal = Field(..., ge=0, max_digits=10, decimal_places=2)
    total_seats: int = Field(..., ge=1)

    @field_validator("event_code", "name", "venue", "category")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Field must contain at least 2 non-whitespace characters")
        return cleaned

    @field_validator("event_datetime")
    @classmethod
    def normalize_datetime(cls, value: datetime) -> datetime:
        return _ensure_utc(value)


class EventUpdate(BaseModel):
    """Payload to update an existing event (Admin only)."""

    event_code: str | None = Field(default=None, min_length=2, max_length=64)
    name: str | None = Field(default=None, min_length=2, max_length=200)
    venue: str | None = Field(default=None, min_length=2, max_length=200)
    category: str | None = Field(default=None, min_length=2, max_length=80)
    event_datetime: datetime | None = None
    ticket_price: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    total_seats: int | None = Field(default=None, ge=1)

    @field_validator("event_code", "name", "venue", "category")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Field must contain at least 2 non-whitespace characters")
        return cleaned

    @field_validator("event_datetime")
    @classmethod
    def normalize_optional_datetime(cls, value: datetime | None) -> datetime | None:
        return _ensure_utc(value) if value is not None else None


class AddSeatsRequest(BaseModel):
    """Payload to add seats to an existing event."""

    seats: StrictInt = Field(..., gt=0)


class EventResponse(BaseModel):
    """Public event representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    event_datetime: datetime
    ticket_price: Decimal
    total_seats: int
    available_seats: int
    created_at: datetime
    updated_at: datetime
