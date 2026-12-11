"""Event API routes."""

from datetime import datetime
from decimal import Decimal
from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session
from app.core.dependencies import get_current_admin
from app.database.connection import get_db
from app.models.event import Event
from app.models.user import User
from app.schemas.event import AddSeatsRequest, EventCreate, EventResponse, EventUpdate
from app.services import event_service

router = APIRouter(prefix="/api/events", tags=["Events"])


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    payload: EventCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> Event:
    """Create a new event (Admin only)."""
    return event_service.create_event(db, payload)


@router.get("", response_model=list[EventResponse], status_code=status.HTTP_200_OK)
def get_upcoming_events(db: Session = Depends(get_db)) -> list[Event]:
    """List all upcoming events."""
    return event_service.list_upcoming_events(db)


@router.get("/admin/all", response_model=list[EventResponse], status_code=status.HTTP_200_OK)
def get_all_events_admin(
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> list[Event]:
    """List all events including past events (Admin only)."""
    return event_service.list_all_events_admin(db)


@router.get("/search", response_model=list[EventResponse], status_code=status.HTTP_200_OK)
def search_events(
    name: str | None = Query(default=None),
    venue: str | None = Query(default=None),
    category: str | None = Query(default=None),
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    min_price: Decimal | None = Query(default=None),
    max_price: Decimal | None = Query(default=None),
    include_past: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> list[Event]:
    """Search and filter events by name, venue, category, date range, and price range."""
    return event_service.search_events(
        db,
        name=name,
        venue=venue,
        category=category,
        start_date=start_date,
        end_date=end_date,
        min_price=min_price,
        max_price=max_price,
        include_past=include_past,
    )


@router.get("/{event_id}", response_model=EventResponse, status_code=status.HTTP_200_OK)
def get_event(event_id: int, db: Session = Depends(get_db)) -> Event:
    """Get details for a single event."""
    return event_service.get_event_by_id(db, event_id)


@router.put("/{event_id}", response_model=EventResponse, status_code=status.HTTP_200_OK)
def update_event(
    event_id: int,
    payload: EventUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> Event:
    """Update an existing event (Admin only)."""
    return event_service.update_event(db, event_id, payload)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> Response:
    """Safely delete an event with no booking history (Admin only)."""
    event_service.delete_event(db, event_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{event_id}/add-seats", response_model=EventResponse, status_code=status.HTTP_200_OK)
def add_seats(
    event_id: int,
    payload: AddSeatsRequest,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> Event:
    """Increase total and available seats for an event (Admin only)."""
    return event_service.add_seats(db, event_id, payload.seats)
