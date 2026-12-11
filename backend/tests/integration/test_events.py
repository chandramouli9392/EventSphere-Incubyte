"""Integration tests for event management, search, filtering, and inventory updates."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from app.core.security import hash_password
from app.models.booking import Booking
from app.models.event import Event
from app.models.user import User


def _create_user_and_token(
    client: TestClient, db_session: Session, email: str, is_admin: bool = False
) -> tuple[User, str]:
    user = User(
        name="Test User",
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


def _future_iso(days: int = 5) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def _past_iso(days: int = 2) -> str:
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()


def test_admin_create_event_success(client: TestClient, db_session: Session) -> None:
    _, token = _create_user_and_token(client, db_session, "admin@test.com", is_admin=True)
    resp = client.post(
        "/api/events",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "event_code": "EVT-2026-001",
            "name": "Symphony Under the Stars",
            "venue": "Grand Amphitheatre",
            "category": "concert",
            "event_datetime": _future_iso(10),
            "ticket_price": "75.50",
            "total_seats": 120,
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["event_code"] == "EVT-2026-001"
    assert data["available_seats"] == 120
    assert Decimal(str(data["ticket_price"])) == Decimal("75.50")


def test_create_duplicate_event_code_returns_409(
    client: TestClient, db_session: Session
) -> None:
    _, token = _create_user_and_token(client, db_session, "admin@test.com", is_admin=True)
    payload = {
        "event_code": "EVT-DUP",
        "name": "Tech Summit",
        "venue": "Convention Center",
        "category": "conference",
        "event_datetime": _future_iso(7),
        "ticket_price": "150.00",
        "total_seats": 200,
    }
    assert client.post("/api/events", headers={"Authorization": f"Bearer {token}"}, json=payload).status_code == 201
    dup = client.post("/api/events", headers={"Authorization": f"Bearer {token}"}, json=payload)
    assert dup.status_code == 409


def test_upcoming_events_excludes_past_events(
    client: TestClient, db_session: Session
) -> None:
    past_event = Event(
        event_code="PAST-1",
        name="Past Jazz Night",
        venue="Blue Note",
        category="concert",
        event_datetime=datetime.now(timezone.utc) - timedelta(days=1),
        ticket_price=Decimal("40.00"),
        total_seats=50,
        available_seats=50,
    )
    future_event = Event(
        event_code="FUT-1",
        name="Future Jazz Night",
        venue="Blue Note",
        category="concert",
        event_datetime=datetime.now(timezone.utc) + timedelta(days=3),
        ticket_price=Decimal("45.00"),
        total_seats=50,
        available_seats=50,
    )
    db_session.add_all([past_event, future_event])
    db_session.commit()

    resp = client.get("/api/events")
    assert resp.status_code == 200
    items = resp.json()
    assert len(items) == 1
    assert items[0]["event_code"] == "FUT-1"


def test_search_and_filter_events(client: TestClient, db_session: Session) -> None:
    now = datetime.now(timezone.utc)
    events = [
        Event(
            event_code="CONF-1",
            name="AI & Cloud Conference",
            venue="Moscone Center",
            category="conference",
            event_datetime=now + timedelta(days=5),
            ticket_price=Decimal("200.00"),
            total_seats=300,
            available_seats=300,
        ),
        Event(
            event_code="CONC-1",
            name="Midnight Rock Live",
            venue="Madison Square Garden",
            category="concert",
            event_datetime=now + timedelta(days=15),
            ticket_price=Decimal("85.00"),
            total_seats=500,
            available_seats=500,
        ),
        Event(
            event_code="SPRT-1",
            name="Championship Finals",
            venue="Wembley Stadium",
            category="sports",
            event_datetime=now + timedelta(days=25),
            ticket_price=Decimal("120.00"),
            total_seats=1000,
            available_seats=1000,
        ),
    ]
    db_session.add_all(events)
    db_session.commit()

    # Search by name
    r_name = client.get("/api/events/search", params={"name": "Midnight"})
    assert r_name.status_code == 200
    assert [e["event_code"] for e in r_name.json()] == ["CONC-1"]

    # Search by venue
    r_venue = client.get("/api/events/search", params={"venue": "Moscone"})
    assert [e["event_code"] for e in r_venue.json()] == ["CONF-1"]

    # Filter by category
    r_cat = client.get("/api/events/search", params={"category": "sports"})
    assert [e["event_code"] for e in r_cat.json()] == ["SPRT-1"]

    # Filter by price range
    r_price = client.get("/api/events/search", params={"min_price": 80, "max_price": 130})
    assert {e["event_code"] for e in r_price.json()} == {"CONC-1", "SPRT-1"}

    # Filter by date range
    start = (now + timedelta(days=10)).isoformat()
    end = (now + timedelta(days=20)).isoformat()
    r_date = client.get("/api/events/search", params={"start_date": start, "end_date": end})
    assert [e["event_code"] for e in r_date.json()] == ["CONC-1"]

    # Combined filters
    r_combined = client.get(
        "/api/events/search",
        params={"category": "concert", "min_price": 50, "max_price": 100, "venue": "Madison"},
    )
    assert [e["event_code"] for e in r_combined.json()] == ["CONC-1"]

    # Invalid price range
    r_bad = client.get("/api/events/search", params={"min_price": 200, "max_price": 50})
    assert r_bad.status_code == 400


def test_update_event_preserves_inventory_integrity(
    client: TestClient, db_session: Session
) -> None:
    user, admin_token = _create_user_and_token(
        client, db_session, "admin@test.com", is_admin=True
    )
    event = Event(
        event_code="UPD-1",
        name="Original Name",
        venue="Arena",
        category="concert",
        event_datetime=datetime.now(timezone.utc) + timedelta(days=5),
        ticket_price=Decimal("50.00"),
        total_seats=100,
        available_seats=70,  # 30 committed
    )
    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)

    # Cannot reduce total_seats below 30 committed seats
    bad_resp = client.put(
        f"/api/events/{event.id}",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"total_seats": 20},
    )
    assert bad_resp.status_code == 400

    # Increasing total_seats to 150 adjusts available_seats to 120
    good_resp = client.put(
        f"/api/events/{event.id}",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"name": "Updated Name", "total_seats": 150},
    )
    assert good_resp.status_code == 200
    assert good_resp.json()["name"] == "Updated Name"
    assert good_resp.json()["total_seats"] == 150
    assert good_resp.json()["available_seats"] == 120


def test_delete_event_conflict_when_bookings_exist(
    client: TestClient, db_session: Session
) -> None:
    user, admin_token = _create_user_and_token(
        client, db_session, "admin@test.com", is_admin=True
    )
    event_with_booking = Event(
        event_code="DEL-BOOKED",
        name="Booked Event",
        venue="Hall A",
        category="theatre",
        event_datetime=datetime.now(timezone.utc) + timedelta(days=5),
        ticket_price=Decimal("60.00"),
        total_seats=50,
        available_seats=48,
    )
    event_empty = Event(
        event_code="DEL-EMPTY",
        name="Empty Event",
        venue="Hall B",
        category="theatre",
        event_datetime=datetime.now(timezone.utc) + timedelta(days=6),
        ticket_price=Decimal("60.00"),
        total_seats=50,
        available_seats=50,
    )
    db_session.add_all([event_with_booking, event_empty])
    db_session.commit()
    db_session.refresh(event_with_booking)
    db_session.refresh(event_empty)

    booking = Booking(
        user_id=user.id,
        event_id=event_with_booking.id,
        tickets=2,
        total_price=Decimal("120.00"),
        status="confirmed",
    )
    db_session.add(booking)
    db_session.commit()

    conflict_resp = client.delete(
        f"/api/events/{event_with_booking.id}",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert conflict_resp.status_code == 409

    ok_resp = client.delete(
        f"/api/events/{event_empty.id}",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert ok_resp.status_code == 204


def test_add_seats_success_and_invalid_quantities(
    client: TestClient, db_session: Session
) -> None:
    _, admin_token = _create_user_and_token(
        client, db_session, "admin@test.com", is_admin=True
    )
    event = Event(
        event_code="SEATS-1",
        name="Seat Expansion",
        venue="Hall",
        category="conference",
        event_datetime=datetime.now(timezone.utc) + timedelta(days=4),
        ticket_price=Decimal("30.00"),
        total_seats=50,
        available_seats=20,
    )
    db_session.add(event)
    db_session.commit()
    db_session.refresh(event)

    for bad_qty in (0, -5):
        resp = client.post(
            f"/api/events/{event.id}/add-seats",
            headers={"Authorization": f"Bearer {admin_token}"},
            json={"seats": bad_qty},
        )
        assert resp.status_code == 422

    ok_resp = client.post(
        f"/api/events/{event.id}/add-seats",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"seats": 25},
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["total_seats"] == 75
    assert ok_resp.json()["available_seats"] == 45
