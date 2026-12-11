"""Ticket booking and cancellation service with PostgreSQL row-level locking."""

from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload
from app.models.booking import Booking
from app.models.event import Event
from app.models.user import User
from app.utils.exceptions import (
    ConflictError,
    ForbiddenError,
    NotFoundError,
    ValidationAppError,
)


def book_tickets(db: Session, event_id: int, user: User, tickets: int) -> Booking:
    """Atomically reserve seats and create a confirmed booking using SELECT FOR UPDATE."""
    if tickets < 1:
        raise ValidationAppError("Ticket quantity must be at least 1")

    try:
        event = db.scalar(
            select(Event).where(Event.id == event_id).with_for_update()
        )
        if event is None:
            raise NotFoundError("Event not found")

        now = datetime.now(timezone.utc)
        event_dt = event.event_datetime
        if event_dt.tzinfo is None:
            event_dt = event_dt.replace(tzinfo=timezone.utc)

        if event_dt <= now:
            raise ValidationAppError("Cannot book tickets for an event that has already started")

        if event.available_seats == 0:
            raise ConflictError("This event is sold out")

        if tickets > event.available_seats:
            raise ConflictError(
                f"Only {event.available_seats} seat(s) available for this event"
            )

        total_price = (Decimal(event.ticket_price) * tickets).quantize(Decimal("0.01"))
        event.available_seats -= tickets

        booking = Booking(
            user_id=user.id,
            event_id=event.id,
            tickets=tickets,
            total_price=total_price,
            status="confirmed",
        )
        db.add(booking)
        db.commit()
        db.refresh(booking)
        # Ensure event relationship is loaded for response serialization
        _ = booking.event
        return booking
    except Exception:
        db.rollback()
        raise


def list_user_bookings(db: Session, user_id: int) -> list[Booking]:
    """Return all bookings belonging to the authenticated user."""
    stmt = (
        select(Booking)
        .options(joinedload(Booking.event))
        .where(Booking.user_id == user_id)
        .order_by(Booking.booked_at.desc())
    )
    return list(db.scalars(stmt).all())


def cancel_booking(db: Session, booking_id: int, user: User) -> Booking:
    """Atomically cancel a confirmed booking owned by user and restore seats."""
    try:
        booking = db.scalar(
            select(Booking).where(Booking.id == booking_id).with_for_update()
        )
        if booking is None:
            raise NotFoundError("Booking not found")

        if booking.user_id != user.id:
            raise ForbiddenError("You can only cancel your own bookings")

        if booking.status != "confirmed":
            raise ValidationAppError("Booking has already been cancelled")

        event = db.scalar(
            select(Event).where(Event.id == booking.event_id).with_for_update()
        )
        if event is None:
            raise NotFoundError("Associated event not found")

        now = datetime.now(timezone.utc)
        event_dt = event.event_datetime
        if event_dt.tzinfo is None:
            event_dt = event_dt.replace(tzinfo=timezone.utc)

        if event_dt <= now:
            raise ValidationAppError("Cannot cancel a booking after the event has started")

        booking.status = "cancelled"
        event.available_seats += booking.tickets

        db.commit()
        db.refresh(booking)
        _ = booking.event
        return booking
    except Exception:
        db.rollback()
        raise
