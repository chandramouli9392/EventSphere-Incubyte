"""Shared Pytest fixtures for PostgreSQL-backed unit, integration, and concurrency tests."""

import os
from collections.abc import Generator
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

# Ensure test environment variables are set before importing app modules
os.environ.setdefault(
    "DATABASE_URL",
    "postgresql+psycopg://eventsphere:eventsphere_dev@localhost:5432/eventsphere_test",
)
os.environ.setdefault(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://eventsphere:eventsphere_dev@localhost:5432/eventsphere_test",
)
os.environ.setdefault("JWT_SECRET_KEY", "test-only-super-secret-key-for-eventsphere-32bytes")
os.environ.setdefault("APP_ENV", "test")

from app.core.config import get_settings  # noqa: E402
from app.database.base import Base  # noqa: E402
from app.database.connection import get_db  # noqa: E402
from app.main import app  # noqa: E402


TEST_DB_URL = get_settings().TEST_DATABASE_URL or get_settings().DATABASE_URL
test_engine = create_engine(TEST_DB_URL, pool_pre_ping=True, pool_size=15, max_overflow=25)
TestingSessionLocal = sessionmaker(
    autocommit=False, autoflush=False, bind=test_engine, class_=Session
)


@pytest.fixture(scope="session")
def setup_test_database() -> Generator[None, None, None]:
    """Create all tables once per test session on PostgreSQL."""
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def clean_tables(setup_test_database: None) -> Generator[None, None, None]:
    """Truncate all tables before each DB-backed test for isolation."""
    with test_engine.begin() as conn:
        conn.execute(text("TRUNCATE TABLE bookings, events, users RESTART IDENTITY CASCADE"))
    yield


@pytest.fixture
def db_session(clean_tables: None) -> Generator[Session, None, None]:
    """Provide a SQLAlchemy session for direct DB assertions."""
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def client(db_session: Session) -> Generator[TestClient, None, None]:
    """Provide a FastAPI TestClient wired to the PostgreSQL test session."""

    def override_get_db() -> Generator[Session, None, None]:
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
