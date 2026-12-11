"""PostgreSQL concurrency and transaction rollback tests for booking and cancellation."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import pytest
from sqlalchemy import select
from app.core.security import hash_password
from app.models.booking import Booking
from app.models.event import Event
from app.models.user import User
from app.services import booking_service
from app.utils.exceptions import ConflictError, ValidationAppError
from tests.conftest import TestingSessionLocal


def test_concurrent_bookings_never_overbook(clean_tables: None) -> None:
    """Spawn 15 concurrent threads competing for 5 seats; only 5 bookings may succeed."""
    setup_db = TestingSessionLocal()
    try:
        event = Event(
            event_code="CONC-RACE-1",
            name="High Demand Concert",
            venue="Arena",
            category="concert",
            event_datetime=datetime.now(timezone.utc) + timedelta(days=10),
            ticket_price=Decimal("100.00"),
            total_seats=5,
            available_seats=5,
        )
        setup_db.add(event)
        users: list[User] = []
        for idx in range(15):
            u = User(
                name=f"User {idx}",
                email=f"conc{idx}@test.com",
                hashed_password=hash_password("Password123!"),
                is_admin=False,
            )
            users.append(u)
        setup_db.add_all(users)
        setup_db.commit()
        setup_db.refresh(event)
        event_id = event.id
        user_ids = [u.id for u in users]
    finally:
        setup_db.close()

    def attempt_book(uid: int) -> bool:
        session = TestingSessionLocal()
        try:
            user = session.get(User, uid)
            assert user is not None
            booking_service.book_tickets(session, event_id, user, 1)
            return True
        except ConflictError:
            return False
        finally:
            session.close()

    with ThreadPoolExecutor(max_workers=15) as executor:
        results = list(executor.map(attempt_book, user_ids))

    assert sum(1 for r in results if r) == 5
    assert sum(1 for r in results if not r) == 10

    verify_db = TestingSessionLocal()
    try:
        refreshed_event = verify_db.get(Event, event_id)
        assert refreshed_event is not None
        assert refreshed_event.available_seats == 0
        confirmed_count = len(
            verify_db.scalars(
                select(Booking).where(
                    Booking.event_id == event_id,
                    Booking.status == "confirmed",
                )
            ).all()
        )
        assert confirmed_count == 5
    finally:
        verify_db.close()


def test_concurrent_cancellations_restore_seats_once(clean_tables: None) -> None:
    """Concurrent cancel calls on the same booking must restore seats only once."""
    setup_db = TestingSessionLocal()
    try:
        user = User(
            name="Owner",
            email="cancelrace@test.com",
            hashed_password=hash_password("Password123!"),
            is_admin=False,
        )
        event = Event(
            event_code="CAN-RACE-1",
            name="Cancel Race Event",
            venue="Hall",
            category="theatre",
            event_datetime=datetime.now(timezone.utc) + timedelta(days=7),
            ticket_price=Decimal("50.00"),
            total_seats=10,
            available_seats=10,
        )
        setup_db.add_all([user, event])
        setup_db.commit()
        setup_db.refresh(user)
        setup_db.refresh(event)

        booking = booking_service.book_tickets(setup_db, event.id, user, 4)
        user_id = user.id
        event_id = event.id
        booking_id = booking.id
    finally:
        setup_db.close()

    def attempt_cancel(_: int) -> bool:
        session = TestingSessionLocal()
        try:
            u = session.get(User, user_id)
            assert u is not None
            booking_service.cancel_booking(session, booking_id, u)
            return True
        except ValidationAppError:
            return False
        finally:
            session.close()

    with ThreadPoolExecutor(max_workers=8) as executor:
        results = list(executor.map(attempt_cancel, range(8)))

    assert sum(1 for r in results if r) == 1

    verify_db = TestingSessionLocal()
    try:
        refreshed_event = verify_db.get(Event, event_id)
        assert refreshed_event is not None
        assert refreshed_event.available_seats == 10
    finally:
        verify_db.close()


def test_booking_rollback_when_insert_fails(
    clean_tables: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    """If booking persistence fails after seat decrement, the transaction rolls back."""
    setup_db = TestingSessionLocal()
    try:
        user = User(
            name="Rollback User",
            email="rollback@test.com",
            hashed_password=hash_password("Password123!"),
            is_admin=False,
        )
        event = Event(
            event_code="ROLLBACK-1",
            name="Rollback Event",
            venue="Hall",
            category="conference",
            event_datetime=datetime.now(timezone.utc) + timedelta(days=5),
            ticket_price=Decimal("25.00"),
            total_seats=10,
            available_seats=10,
        )
        setup_db.add_all([user, event])
        setup_db.commit()
        setup_db.refresh(user)
        setup_db.refresh(event)

        original_commit = setup_db.commit

        def failing_commit() -> None:
            raise RuntimeError("Simulated DB commit failure")

        monkeypatch.setattr(setup_db, "commit", failing_commit)
        with pytest.raises(RuntimeError, match="Simulated DB commit failure"):
            booking_service.book_tickets(setup_db, event.id, user, 3)

        monkeypatch.setattr(setup_db, "commit", original_commit)
        setup_db.expire_all()
        refreshed = setup_db.get(Event, event.id)
        assert refreshed is not None
        assert refreshed.available_seats == 10
    finally:
        setup_db.close()
