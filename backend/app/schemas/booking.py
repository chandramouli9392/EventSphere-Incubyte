"""Pydantic schemas for ticket bookings and cancellations."""

from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field, StrictInt
from app.schemas.event import EventResponse


class BookTicketsRequest(BaseModel):
    """Payload to book one or more tickets for an event."""

    tickets: StrictInt = Field(..., ge=1)


class BookingResponse(BaseModel):
    """Booking record with nested event details."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: Decimal
    booked_at: datetime
    status: str
    event: EventResponse
