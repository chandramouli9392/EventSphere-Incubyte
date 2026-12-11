# EventSphere — Event Ticket Booking System

EventSphere is a full-stack Event Ticket Booking Platform built for the **Incubyte Software Craftsperson Assessment**. It provides a clean, responsive React + TypeScript frontend backed by a FastAPI + SQLAlchemy 2.x + PostgreSQL API with JWT authentication, role-based access control, atomic ticket booking with row-level locking (`SELECT ... FOR UPDATE`), and comprehensive automated tests.

---

## Problem Statement & Objectives

Live event ticketing systems must guarantee inventory integrity under concurrent demand while delivering a fast, intuitive discovery and booking experience. EventSphere solves this by:

- Providing **Customers** with upcoming event discovery, multi-criteria search/filtering, real-time seat availability, atomic multi-ticket booking, booking history, and self-service cancellation.
- Providing **Administrators** with full event lifecycle management (create, update, safe delete, and seat capacity expansion) behind strict role-based authorization.
- Enforcing **PostgreSQL ACID transactions and pessimistic row-level locks** (`SELECT FOR UPDATE`) so concurrent booking or cancellation requests can never overbook or double-restore seats.

---

## Features

### Customer Features
- **Account Registration & Login**: Secure registration (always creates a standard customer account) and JWT-authenticated login.
- **Event Discovery & Search**: Browse upcoming events (past events excluded) and filter by event name, venue, category, date range, and price range, with client-side sorting.
- **Ticket Booking**: Quantity selector with live total price preview, disabled states for unauthenticated users, sold-out events, or started events.
- **My Bookings & Cancellation**: View booking history with price snapshots at booking time, and cancel confirmed upcoming bookings with confirmation dialogs and automatic seat restoration.

### Administrator Features
- **Admin Dashboard**: Overview metrics (total events, upcoming events, total seat capacity, available seats) and searchable/filterable event table.
- **Event Management**: Create events with unique event codes, edit event details (preserving committed seat invariants), add seats to existing events, and safely delete events (blocked with `409 Conflict` if booking history exists).
- **Secure Admin Bootstrap**: Explicit CLI command (`python -m app.cli create-admin`) with no hardcoded production credentials.

---

## Technology Stack

### Backend
- **Python 3.12** / **FastAPI** / **Uvicorn**
- **PostgreSQL 16** / **SQLAlchemy 2.0** / **Alembic** / **psycopg 3**
- **Pydantic v2** / **pydantic-settings**
- **PyJWT** / **bcrypt**
- **Pytest** / **HTTPX**

### Frontend
- **React 18** / **TypeScript** / **Vite**
- **Tailwind CSS** / **Framer Motion** / **Lucide React**
- **React Router v7** / **Axios**
- **Vitest** / **React Testing Library**

---

## Architecture Overview

```
EventSphere/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, exception handlers, routers
│   │   ├── cli.py               # Admin bootstrap CLI
│   │   ├── core/                # Settings, bcrypt/JWT security, auth dependencies
│   │   ├── database/            # SQLAlchemy DeclarativeBase & PostgreSQL session
│   │   ├── models/              # User, Event, Booking ORM models + DB constraints
│   │   ├── schemas/             # Pydantic v2 request/response DTOs
│   │   ├── routers/             # Thin HTTP route handlers (auth, events, bookings)
│   │   ├── services/            # Business logic & transactional locking
│   │   └── utils/               # Domain exceptions & FastAPI error handlers
│   ├── alembic/                 # Database migrations (0001_initial_schema)
│   └── tests/                   # unit/, integration/, concurrency/
├── frontend/
│   ├── src/
│   │   ├── components/          # Navbar, Footer, EventCard, ConfirmDialog, ProtectedRoute
│   │   ├── context/             # AuthContext, ToastContext
│   │   ├── pages/               # Home, Login, Register, Events, EventDetails, MyBookings, Admin
│   │   ├── services/            # Centralized Axios client & API modules
│   │   ├── types/               # TypeScript interfaces
│   │   └── utils/               # Currency, date, and category helpers
│   └── tests/                   # Vitest + React Testing Library suites
├── docker-compose.yml           # PostgreSQL 16 service
├── prompts/                     # AI conversation history
├── reports/                     # Test report
└── screenshots/                 # Application screenshots
```

---

## Database Design

Three PostgreSQL tables managed via Alembic (`backend/alembic/versions/0001_initial_schema.py`):

1. **`users`**: `id` (PK), `name`, `email` (unique, indexed), `hashed_password`, `is_admin` (boolean, default `false`), `created_at` (UTC).
2. **`events`**: `id` (PK), `event_code` (unique, indexed), `name`, `venue`, `category`, `event_datetime` (timezone-aware UTC), `ticket_price` (`Numeric(10,2) >= 0`), `total_seats` (`>= 0`), `available_seats` (`>= 0` and `<= total_seats`), `created_at`, `updated_at`.
3. **`bookings`**: `id` (PK), `user_id` (FK -> `users.id`), `event_id` (FK -> `events.id`), `tickets` (`> 0`), `total_price` (`Numeric(10,2)` snapshot at booking time), `booked_at` (UTC), `status` (`'confirmed'` or `'cancelled'`).

---

## API Documentation

Interactive OpenAPI/Swagger documentation is available at `http://localhost:8000/docs` when the backend is running.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new customer (`is_admin` always `false`) |
| `POST` | `/api/auth/login` | Public | Authenticate and receive JWT access token |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile |
| `GET` | `/api/events` | Public | List upcoming events (`event_datetime > now`) |
| `GET` | `/api/events/search` | Public | Filter by name, venue, category, date range, price range |
| `GET` | `/api/events/{id}` | Public | Get event details |
| `GET` | `/api/events/admin/all` | Admin | List all events including past events |
| `POST` | `/api/events` | Admin | Create a new event |
| `PUT` | `/api/events/{id}` | Admin | Update event while preserving committed seats |
| `DELETE` | `/api/events/{id}` | Admin | Safely delete event (409 if bookings exist) |
| `POST` | `/api/events/{id}/add-seats` | Admin | Increase `total_seats` and `available_seats` |
| `POST` | `/api/events/{id}/book` | Authenticated | Atomically book `{"tickets": N}` |
| `GET` | `/api/bookings/me` | Authenticated | List current user's bookings |
| `POST` | `/api/bookings/{id}/cancel` | Owner | Atomically cancel confirmed upcoming booking |

---

## Concurrency & Transaction Handling

- **Booking (`POST /api/events/{id}/book`)**: Locks the target `events` row with `SELECT ... FOR UPDATE`, verifies `event_datetime > now(UTC)` and `available_seats >= tickets`, decrements `available_seats`, inserts `Booking` with a price snapshot, and commits in a single transaction (rolling back on any failure).
- **Cancellation (`POST /api/bookings/{id}/cancel`)**: Locks the `bookings` row first (`FOR UPDATE`), verifies ownership (`booking.user_id == current_user.id`) and `status == 'confirmed'`, locks the `events` row (`FOR UPDATE`), verifies the event has not started, marks the booking `'cancelled'`, and restores `available_seats`.

---

## Installation & Setup

### 1. Start PostgreSQL
```bash
docker compose up -d
```
Ensure both `eventsphere` and `eventsphere_test` databases exist (create `eventsphere_test` if running tests):
```bash
docker exec -it eventsphere-postgres psql -U eventsphere -d eventsphere -c "CREATE DATABASE eventsphere_test;"
```

### 2. Configure Backend Environment
```bash
cd backend
cp .env.example .env
# Edit backend/.env and set a strong JWT_SECRET_KEY (at least 16 chars, non-placeholder)
```

### 3. Install Backend Dependencies & Run Migrations
```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate
# macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
```

### 4. Bootstrap an Administrator
```bash
cd backend
python -m app.cli create-admin --name "Admin User" --email "admin@eventsphere.local" --password "StrongAdminPassword123!"
```

### 5. Start Backend & Frontend
```bash
# Terminal 1 (Backend)
cd backend
uvicorn app.main:app --reload --port 8000

# Terminal 2 (Frontend)
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

---

## Running Tests

### Backend (Pytest + HTTPX + PostgreSQL)
```bash
cd backend
pytest
```

### Frontend (Vitest + React Testing Library + Production Build)
```bash
cd frontend
npm test
npm run build
```

---

## My AI Usage

- **AI Tool Used**: Google Antigravity AI Agent.
- **How AI Was Used**:
  - **Planning & Architecture**: Structured the modular FastAPI service/router/schema/model separation, PostgreSQL check constraints, and React component hierarchy against the Incubyte TDD Kata specification.
  - **Code Generation**: Assisted in scaffolding SQLAlchemy 2.x models, Alembic migrations, Pydantic v2 validation schemas, transactional `SELECT FOR UPDATE` booking/cancellation services, and the Tailwind CSS + Framer Motion frontend.
  - **Test Generation**: Assisted in authoring Pytest unit/integration/concurrency tests and Vitest + React Testing Library component/interaction tests.
  - **Documentation**: Assisted in structuring this `README.md` and `reports/test-report.md`.
- **Human Review & Verification**:
  - All generated business rules (ownership enforcement on cancellation, committed-seat protection on event update, safe event deletion conflict handling, non-admin public registration enforcement, and secret startup validation) are designed for direct verification against PostgreSQL and Vitest.
- **Reflection**:
  - Using an AI coding agent accelerated boilerplate and multi-layer wiring while keeping focus on transactional invariants, clean separation of concerns, and testability.
