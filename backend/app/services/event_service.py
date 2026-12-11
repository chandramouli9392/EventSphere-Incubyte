"""Event management, search, and seat inventory service."""

from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models.booking import Booking
from app.models.event import Event
from app.schemas.event import EventCreate, EventUpdate
from app.utils.exceptions import ConflictError, NotFoundError, ValidationAppError


def create_event(db: Session, payload: EventCreate) -> Event:
    """Create a new event and initialize available_seats equal to total_seats."""
    existing = db.scalar(select(Event).where(Event.event_code == payload.event_code))
    if existing is not None:
        raise ConflictError(f"Event code '{payload.event_code}' already exists")

    event = Event(
        event_code=payload.event_code,
        name=payload.name,
        venue=payload.venue,
        category=payload.category.lower(),
        event_datetime=payload.event_datetime,
        ticket_price=payload.ticket_price,
        total_seats=payload.total_seats,
        available_seats=payload.total_seats,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


def list_upcoming_events(db: Session) -> list[Event]:
    """Return all upcoming events ordered chronologically."""
    now = datetime.now(timezone.utc)
    stmt = (
        select(Event)
        .where(Event.event_datetime > now)
        .order_by(Event.event_datetime.asc())
    )
    return list(db.scalars(stmt).all())


def list_all_events_admin(db: Session) -> list[Event]:
    """Return all events (including past) for admin management."""
    stmt = select(Event).order_by(Event.event_datetime.desc())
    return list(db.scalars(stmt).all())


def get_event_by_id(db: Session, event_id: int) -> Event:
    """Fetch a single event or raise NotFoundError."""
    event = db.get(Event, event_id)
    if event is None:
        raise NotFoundError("Event not found")
    return event


def search_events(
    db: Session,
    *,
    name: str | None = None,
    venue: str | None = None,
    category: str | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    min_price: Decimal | None = None,
    max_price: Decimal | None = None,
    include_past: bool = False,
) -> list[Event]:
    """Search and filter events with combinable criteria."""
    if min_price is not None and min_price < 0:
        raise ValidationAppError("min_price cannot be negative")
    if max_price is not None and max_price < 0:
        raise ValidationAppError("max_price cannot be negative")
    if min_price is not None and max_price is not None and min_price > max_price:
        raise ValidationAppError("min_price cannot exceed max_price")

    if start_date is not None and start_date.tzinfo is None:
        start_date = start_date.replace(tzinfo=timezone.utc)
    if end_date is not None and end_date.tzinfo is None:
        end_date = end_date.replace(tzinfo=timezone.utc)
    if start_date is not None and end_date is not None and start_date > end_date:
        raise ValidationAppError("start_date cannot be after end_date")

    stmt = select(Event)
    if not include_past:
        stmt = stmt.where(Event.event_datetime > datetime.now(timezone.utc))
    if name:
        stmt = stmt.where(Event.name.ilike(f"%{name.strip()}%"))
    if venue:
        stmt = stmt.where(Event.venue.ilike(f"%{venue.strip()}%"))
    if category:
        stmt = stmt.where(Event.category.ilike(category.strip()))
    if start_date is not None:
        stmt = stmt.where(Event.event_datetime >= start_date)
    if end_date is not None:
        stmt = stmt.where(Event.event_datetime <= end_date)
    if min_price is not None:
        stmt = stmt.where(Event.ticket_price >= min_price)
    if max_price is not None:
        stmt = stmt.where(Event.ticket_price <= max_price)

    stmt = stmt.order_by(Event.event_datetime.asc())
    return list(db.scalars(stmt).all())


def update_event(db: Session, event_id: int, payload: EventUpdate) -> Event:
    """Update event details while preserving seat inventory invariants."""
    event = db.scalar(select(Event).where(Event.id == event_id).with_for_update())
    if event is None:
        raise NotFoundError("Event not found")

    if payload.event_code is not None and payload.event_code != event.event_code:
        duplicate = db.scalar(
            select(Event).where(
                Event.event_code == payload.event_code,
                Event.id != event_id,
            )
        )
        if duplicate is not None:
            raise ConflictError(f"Event code '{payload.event_code}' already exists")
        event.event_code = payload.event_code

    if payload.name is not None:
        event.name = payload.name
    if payload.venue is not None:
        event.venue = payload.venue
    if payload.category is not None:
        event.category = payload.category.lower()
    if payload.event_datetime is not None:
        event.event_datetime = payload.event_datetime
    if payload.ticket_price is not None:
        event.ticket_price = payload.ticket_price

    if payload.total_seats is not None:
        committed_seats = event.total_seats - event.available_seats
        if payload.total_seats < committed_seats:
            raise ValidationAppError(
                f"Total seats ({payload.total_seats}) cannot be less than committed seats ({committed_seats})"
            )
        event.total_seats = payload.total_seats
        event.available_seats = payload.total_seats - committed_seats

    db.commit()
    db.refresh(event)
    return event


def delete_event(db: Session, event_id: int) -> None:
    """Safely delete an event only if it has no booking history."""
    event = db.scalar(select(Event).where(Event.id == event_id).with_for_update())
    if event is None:
        raise NotFoundError("Event not found")

    has_booking = db.scalar(
        select(Booking.id).where(Booking.event_id == event_id).limit(1)
    )
    if has_booking is not None:
        raise ConflictError("Cannot delete event with existing booking history")

    db.delete(event)
    db.commit()


def add_seats(db: Session, event_id: int, seats: int) -> Event:
    """Atomically increase total_seats and available_seats for an event."""
    if seats <= 0:
        raise ValidationAppError("Seat quantity must be a positive integer")

    event = db.scalar(select(Event).where(Event.id == event_id).with_for_update())
    if event is None:
        raise NotFoundError("Event not found")

    event.total_seats += seats
    event.available_seats += seats
    db.commit()
    db.refresh(event)
    return event
