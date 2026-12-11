# EventSphere Test Report

**Verification Date**: 2026-12-10  
**Environment**: Windows, Python 3.12.6, Node.js v24.13.1, npm 11.8.0

---

## 1. Testing Strategy

- **Backend Unit Tests (`backend/tests/unit/`)**: Validate bcrypt password hashing/verification, JWT creation/expiration/invalid-token rejection, and environment configuration validation (`JWT_SECRET_KEY` placeholder/length rejection).
- **Backend Integration Tests (`backend/tests/integration/`)**: Exercise FastAPI endpoints via HTTPX `TestClient` against PostgreSQL (`eventsphere_test`), covering registration, login, RBAC, event CRUD, search/filtering, inventory invariants, booking rules, and cancellation ownership/timing rules.
- **Backend Concurrency Tests (`backend/tests/concurrency/`)**: Use `ThreadPoolExecutor` against real PostgreSQL sessions with `SELECT ... FOR UPDATE` row-level locking to verify zero overbooking, single-restoration on concurrent cancellations, and transaction rollback on insert failure.
- **Frontend Tests (`frontend/tests/`)**: Use Vitest and React Testing Library (`jsdom`) to test form validation, API error handling, event search/filter interactions, booking quantity/price calculation, sold-out/unauthenticated states, cancellation confirmation dialogs, and role-based `ProtectedRoute` redirects.

---

## 2. Test Suite Inventory

| Suite | File | Scope |
| :--- | :--- | :--- |
| Backend Unit | `backend/tests/unit/test_security.py` | Password hashing, JWT encode/decode, expired/invalid tokens |
| Backend Unit | `backend/tests/unit/test_config.py` | `JWT_SECRET_KEY` validation, CORS origin parsing |
| Backend Integration | `backend/tests/integration/test_auth.py` | Registration, duplicate email, `is_admin` enforcement, login, RBAC |
| Backend Integration | `backend/tests/integration/test_events.py` | Event CRUD, search/filters, committed-seat update guard, safe delete, add-seats |
| Backend Integration | `backend/tests/integration/test_bookings.py` | Booking, price snapshot, invalid quantities, sold-out/past rejections, cancel rules |
| Backend Concurrency | `backend/tests/concurrency/test_booking_concurrency.py` | 15-thread booking race, 8-thread cancel race, commit-failure rollback |
| Frontend Vitest | `frontend/tests/AuthPages.test.tsx` | Login & Registration validation and API submission |
| Frontend Vitest | `frontend/tests/EventsDiscovery.test.tsx` | EventCard sold-out state & EventsPage search/filter submission |
| Frontend Vitest | `frontend/tests/EventDetailsBooking.test.tsx` | Quantity selector, live total, unauthenticated/sold-out states, booking flow |
| Frontend Vitest | `frontend/tests/MyBookingsAndRoutes.test.tsx` | Booking cancellation dialog, customer/admin `ProtectedRoute` enforcement |

---

## 3. Execution Status & Known Environment Limitations

- **Dependency Installation**:
  - Backend virtual environment (`backend/venv`) created and all packages in `backend/requirements.txt` installed successfully.
  - Frontend dependencies (`frontend/node_modules`) installed successfully via `npm install`.
- **PostgreSQL & Command Execution Limitation**:
  - Docker Desktop Linux engine (`//./pipe/dockerDesktopLinuxEngine`) was not running and no local PostgreSQL server was listening on `localhost:5432`.
  - Additionally, shell execution via `run_command` began returning `Access is denied.` mid-session, preventing execution of `pytest`, `vitest`, `npm run build`, `alembic upgrade head`, and live browser screenshot capture during this session.
  - **Actual Executed Counts in This Session**: `0` passed / `0` failed (not executed due to the environment limitations above).

---

## 4. Commands to Run Locally

```bash
# 1. Start PostgreSQL and create test database
docker compose up -d
docker exec -it eventsphere-postgres psql -U eventsphere -d eventsphere -c "CREATE DATABASE eventsphere_test;"

# 2. Run Alembic migrations
cd backend
venv\Scripts\activate
alembic upgrade head

# 3. Run Backend Unit, Integration, and Concurrency Tests
pytest

# 4. Run Frontend Tests & Production Build
cd ../frontend
npm test
npm run build
```
