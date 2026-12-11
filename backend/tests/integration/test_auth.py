"""Integration tests for authentication and role-based access control."""

from datetime import timedelta
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from app.core.security import create_access_token, hash_password
from app.models.user import User


def test_register_customer_success(client: TestClient) -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Alice Johnson",
            "email": "alice@example.com",
            "password": "StrongPassword123!",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "alice@example.com"
    assert data["name"] == "Alice Johnson"
    assert data["is_admin"] is False
    assert "password" not in data
    assert "hashed_password" not in data


def test_register_ignores_is_admin_and_forces_customer(client: TestClient) -> None:
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Mallory",
            "email": "mallory@example.com",
            "password": "StrongPassword123!",
            "is_admin": True,
        },
    )
    assert response.status_code == 201
    assert response.json()["is_admin"] is False


def test_register_duplicate_email_returns_conflict(client: TestClient) -> None:
    payload = {
        "name": "Alice",
        "email": "alice@example.com",
        "password": "StrongPassword123!",
    }
    first = client.post("/api/auth/register", json=payload)
    assert first.status_code == 201

    second = client.post("/api/auth/register", json=payload)
    assert second.status_code == 409


def test_register_invalid_input_returns_422(client: TestClient) -> None:
    response = client.post(
        "/api/auth/register",
        json={"name": "", "email": "not-an-email", "password": "123"},
    )
    assert response.status_code == 422


def test_login_success_returns_jwt_and_user(client: TestClient) -> None:
    client.post(
        "/api/auth/register",
        json={
            "name": "Bob Smith",
            "email": "bob@example.com",
            "password": "StrongPassword123!",
        },
    )
    response = client.post(
        "/api/auth/login",
        json={"email": "bob@example.com", "password": "StrongPassword123!"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "bob@example.com"
    assert data["user"]["is_admin"] is False


def test_login_wrong_password_returns_401(client: TestClient) -> None:
    client.post(
        "/api/auth/register",
        json={
            "name": "Bob Smith",
            "email": "bob@example.com",
            "password": "StrongPassword123!",
        },
    )
    response = client.post(
        "/api/auth/login",
        json={"email": "bob@example.com", "password": "WrongPassword!"},
    )
    assert response.status_code == 401


def test_protected_endpoint_missing_token_returns_401(client: TestClient) -> None:
    response = client.get("/api/auth/me")
    assert response.status_code == 401


def test_protected_endpoint_invalid_token_returns_401(client: TestClient) -> None:
    response = client.get(
        "/api/auth/me",
        headers={"Authorization": "Bearer invalid.token.value"},
    )
    assert response.status_code == 401


def test_protected_endpoint_expired_token_returns_401(
    client: TestClient, db_session: Session
) -> None:
    user = User(
        name="Expired User",
        email="expired@example.com",
        hashed_password=hash_password("StrongPassword123!"),
        is_admin=False,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)

    expired_token = create_access_token(
        subject=str(user.id),
        expires_delta=timedelta(minutes=-1),
    )
    response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )
    assert response.status_code == 401


def test_customer_cannot_access_admin_endpoint(client: TestClient) -> None:
    client.post(
        "/api/auth/register",
        json={
            "name": "Customer",
            "email": "customer@example.com",
            "password": "StrongPassword123!",
        },
    )
    login_resp = client.post(
        "/api/auth/login",
        json={"email": "customer@example.com", "password": "StrongPassword123!"},
    )
    token = login_resp.json()["access_token"]
    response = client.get(
        "/api/events/admin/all",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 403


def test_admin_can_access_admin_endpoint(client: TestClient, db_session: Session) -> None:
    admin = User(
        name="Admin User",
        email="admin@example.com",
        hashed_password=hash_password("AdminPassword123!"),
        is_admin=True,
    )
    db_session.add(admin)
    db_session.commit()

    login_resp = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "AdminPassword123!"},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]

    response = client.get(
        "/api/events/admin/all",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
