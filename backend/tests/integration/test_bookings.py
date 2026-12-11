"""Integration tests for ticket booking, history, and cancellation."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from app.core.security import hash_password
from app.models.event import Event
from app.models.user import User


def _create_user_and_token(
    client: TestClient, db_session: Session, email: str, is_admin: bool = False
) -> tuple[User, str]:
    user = User(
        name=email.split("@")[0],
        email=email,
        hashed_password=hash_password("Password123!"),
        is_admin=is_admin,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    resp = client.post(
        "/api/auth/login",
        json={"email": email, "password": "Password123!"},
    )
    return user, resp.json()["access_token"]


def _create_event(
    db_session: Session,
    *,
    code: str = "EVT-1",
    price: Decimal = Decimal("49.50"),
    total_seats: int = 10,
    available_seats: int = 10,
    days_offset: int = 5,
) -> Event:
    event = Event(
        event_code=code,
        name="Test Event",
        venue="Main Hall",
        category="concert",
        event_datetime=datetime.now(timezone.utc) + timedelta(days=days_offset),
        ticket_price=price,
        total_seats=total_seats,
        available_seats=available_seats,
    )
    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)
    return event


def test_book_tickets_success_and_price_snapshot(
    client: TestClient, db_session: Session
) -> None:
    _, token = _create_user_and_token(client, db_session, "alice@test.com")
    event = _create_event(db_session, price=Decimal("45.00"), total_seats=20, available_seats=20)

    resp = client.post(
        f"/api/events/{event.id}/book",
        headers={"Authorization": f"Bearer {token}"},
        json={"tickets": 3},
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["tickets"] == 3
    assert Decimal(str(data["total_price"])) == Decimal("135.00")
    assert data["status"] == "confirmed"

    db_session.refresh(event)
    assert event.available_seats == 17

    # Updating event price later must not alter existing booking total_price
    event.ticket_price = Decimal("99.00")
    db_session.commit()
    me_resp = client.get("/api/bookings/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    assert Decimal(str(me_resp.json()[0]["total_price"])) == Decimal("135.00")


def test_book_invalid_ticket_quantities_preserve_inventory(
    client: TestClient, db_session: Session
) -> None:
    _, token = _create_user_and_token(client, db_session, "alice@test.com")
    event = _create_event(db_session, total_seats=10, available_seats=10)

    for bad_payload in ({"tickets": 0}, {"tickets": -2}, {"tickets": 1.5}, {"tickets": "two"}):
        resp = client.post(
            f"/api/events/{event.id}/book",
            headers={"Authorization": f"Bearer {token}"},
            json=bad_payload,
        )
        assert resp.status_code == 422

    db_session.refresh(event)
    assert event.available_seats == 10


def test_book_sold_out_and_insufficient_seats(
    client: TestClient, db_session: Session
) -> None:
    _, token = _create_user_and_token(client, db_session, "alice@test.com")
    sold_out = _create_event(db_session, code="SOLD-1", total_seats=10, available_seats=0)
    low_seats = _create_event(db_session, code="LOW-1", total_seats=10, available_seats=2)

    r1 = client.post(
        f"/api/events/{sold_out.id}/book",
        headers={"Authorization": f"Bearer {token}"},
        json={"tickets": 1},
    )
    assert r1.status_code == 409

    r2 = client.post(
        f"/api/events/{low_seats.id}/book",
        headers={"Authorization": f"Bearer {token}"},
        json={"tickets": 5},
    )
    assert r2.status_code == 409
    db_session.refresh(low_seats)
    assert low_seats.available_seats == 2


def test_book_past_event_rejected(client: TestClient, db_session: Session) -> None:
    _, token = _create_user_and_token(client, db_session, "alice@test.com")
    past_event = _create_event(db_session, code="PAST-BOOK", days_offset=-1)

    resp = client.post(
        f"/api/events/{past_event.id}/book",
        headers={"Authorization": f"Bearer {token}"},
        json={"tickets": 1},
    )
    assert resp.status_code == 400


def test_user_booking_history_isolated_per_user(
    client: TestClient, db_session: Session
) -> None:
    _, token_a = _create_user_and_token(client, db_session, "a@test.com")
    _, token_b = _create_user_and_token(client, db_session, "b@test.com")
    event = _create_event(db_session, code="HIST-1", total_seats=20, available_seats=20)

    client.post(
        f"/api/events/{event.id}/book",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"tickets": 2},
    )
    client.post(
        f"/api/events/{event.id}/book",
        headers={"Authorization": f"Bearer {token_b}"},
        json={"tickets": 3},
    )

    resp_a = client.get("/api/bookings/me", headers={"Authorization": f"Bearer {token_a}"})
    assert len(resp_a.json()) == 1
    assert resp_a.json()[0]["tickets"] == 2


def test_cancel_booking_success_and_duplicate_cancel_rejected(
    client: TestClient, db_session: Session
) -> None:
    _, token = _create_user_and_token(client, db_session, "alice@test.com")
    event = _create_event(db_session, code="CAN-1", total_seats=10, available_seats=10)

    book_resp = client.post(
        f"/api/events/{event.id}/book",
        headers={"Authorization": f"Bearer {token}"},
        json={"tickets": 4},
    )
    booking_id = book_resp.json()["id"]

    cancel_resp = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert cancel_resp.status_code == 200
    assert cancel_resp.json()["status"] == "cancelled"

    db_session.refresh(event)
    assert event.available_seats == 10

    # Duplicate cancellation rejected
    dup_resp = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert dup_resp.status_code == 400


def test_cancel_booking_by_another_user_or_admin_forbidden(
    client: TestClient, db_session: Session
) -> None:
    _, owner_token = _create_user_and_token(client, db_session, "owner@test.com")
    _, other_token = _create_user_and_token(client, db_session, "other@test.com")
    _, admin_token = _create_user_and_token(client, db_session, "admin@test.com", is_admin=True)
    event = _create_event(db_session, code="OWN-1", total_seats=10, available_seats=10)

    booking_id = client.post(
        f"/api/events/{event.id}/book",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"tickets": 2},
    ).json()["id"]

    r_other = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers={"Authorization": f"Bearer {other_token}"},
    )
    assert r_other.status_code == 403

    r_admin = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert r_admin.status_code == 403


def test_cancel_after_event_start_rejected(
    client: TestClient, db_session: Session
) -> None:
    _, token = _create_user_and_token(client, db_session, "alice@test.com")
    event = _create_event(db_session, code="START-1", total_seats=10, available_seats=10)

    booking_id = client.post(
        f"/api/events/{event.id}/book",
        headers={"Authorization": f"Bearer {token}"},
        json={"tickets": 1},
    ).json()["id"]

    # Simulate time passing so event has started
    event.event_datetime = datetime.now(timezone.utc) - timedelta(minutes=5)
    db_session.commit()

    resp = client.post(
        f"/api/bookings/{booking_id}/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 400


def test_cancel_nonexistent_booking_returns_404(
    client: TestClient, db_session: Session
) -> None:
    _, token = _create_user_and_token(client, db_session, "alice@test.com")
    resp = client.post(
        "/api/bookings/99999/cancel",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert resp.status_code == 404
