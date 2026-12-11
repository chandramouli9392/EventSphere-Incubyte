"""Booking and cancellation API routes."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.core.dependencies import get_current_user
from app.database.connection import get_db
from app.models.booking import Booking
from app.models.user import User
from app.schemas.booking import BookingResponse, BookTicketsRequest
from app.services import booking_service

router = APIRouter(tags=["Bookings"])


@router.post(
    "/api/events/{event_id}/book",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
)
def book_event_tickets(
    event_id: int,
    payload: BookTicketsRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Booking:
    """Book one or more tickets for an upcoming event."""
    return booking_service.book_tickets(db, event_id, current_user, payload.tickets)


@router.get(
    "/api/bookings/me",
    response_model=list[BookingResponse],
    status_code=status.HTTP_200_OK,
)
def get_my_bookings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Booking]:
    """Retrieve the authenticated user's booking history."""
    return booking_service.list_user_bookings(db, current_user.id)


@router.post(
    "/api/bookings/{booking_id}/cancel",
    response_model=BookingResponse,
    status_code=status.HTTP_200_OK,
)
def cancel_my_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Booking:
    """Cancel a confirmed booking owned by the authenticated user."""
    return booking_service.cancel_booking(db, booking_id, current_user)
