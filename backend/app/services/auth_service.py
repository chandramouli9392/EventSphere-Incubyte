"""Authentication and user bootstrap service."""

from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse
from app.schemas.user import UserResponse
from app.utils.exceptions import ConflictError, UnauthorizedError


def register_customer(db: Session, payload: RegisterRequest) -> User:
    """Register a new customer account. Always enforces is_admin=False."""
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        raise ConflictError("An account with this email already exists")

    user = User(
        name=payload.name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
        is_admin=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, payload: LoginRequest) -> TokenResponse:
    """Validate credentials and issue a signed JWT access token."""
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise UnauthorizedError("Invalid email or password")

    token = create_access_token(
        subject=str(user.id),
        extra_claims={"is_admin": user.is_admin, "email": user.email},
    )
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


def create_admin_user(db: Session, name: str, email: str, password: str) -> User:
    """Bootstrap an administrator account via CLI or controlled setup."""
    normalized_email = email.strip().lower()
    existing = db.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        raise ConflictError(f"User with email {normalized_email} already exists")

    admin = User(
        name=name.strip(),
        email=normalized_email,
        hashed_password=hash_password(password),
        is_admin=True,
    )
    db.add(admin)
    db.commit()
    db.refresh(admin)
    return admin
