<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:090979,50:0057B8,100:00D4FF&height=230&section=header&text=EventSphere&fontSize=65&fontColor=ffffff&animation=fadeIn&fontAlignY=38&desc=Discover.%20Book.%20Experience.&descSize=20&descAlignY=58" width="100%" />

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=19&duration=3000&pause=900&color=00D4FF&center=true&vCenter=true&width=750&lines=Next-Generation+Event+Ticketing+Platform;Built+with+FastAPI+%2B+React+%2B+PostgreSQL;Atomic+Bookings+%7C+Secure+Authentication;Designed+for+Reliability+Under+Concurrency" alt="Typing SVG" />

<br/>

**A Full-Stack Event Ticket Booking Platform**

Built for the Incubyte Software Craftsperson Assessment.

<br/>

[![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Frontend-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)

<br/>

[Features](#-key-features) • [Architecture](#-system-architecture) • [Tech Stack](#-technology-stack) • [API](#-api-reference) • [Setup](#-installation--setup) • [Testing](#-testing) • [AI Usage](#-ai-usage)

</div>

---

## ✨ About EventSphere

EventSphere is a full-stack event ticket booking platform designed to deliver a seamless event discovery and ticket purchasing experience while maintaining strict inventory integrity.

The platform combines a responsive **React + TypeScript frontend** with a **FastAPI + SQLAlchemy + PostgreSQL backend**.

Its core engineering focus is reliable transactional booking under concurrent demand.

### 🎯 Core Engineering Goals

- Secure authentication with JWT and role-based authorization.
- Fast event discovery with multi-criteria filtering.
- Atomic multi-ticket booking.
- Prevention of overbooking through PostgreSQL row-level locking.
- Reliable booking cancellation and seat restoration.
- Clean, modular, maintainable architecture.
- Automated backend and frontend testing.

---

## 🚀 Key Features

<table>
<tr>
<td width="50%">

### 👤 Customer Experience

- Secure registration and login.
- Browse upcoming events.
- Search by event name and venue.
- Filter by category and date.
- Filter by ticket price.
- View event details and availability.
- Select multiple tickets.
- Preview total booking price.
- View personal booking history.
- Cancel eligible bookings.
- Automatic seat restoration.

</td>
<td width="50%">

### 🛡️ Administrator Experience

- Protected admin dashboard.
- Event management overview.
- Create new events.
- Update existing events.
- Delete events safely.
- Expand ticket capacity.
- Search and filter events.
- Manage event availability.
- Protected administrator operations.
- Secure admin bootstrap CLI.

</td>
</tr>
</table>

---

## ⚡ Engineering Highlights

### 1. Atomic Ticket Booking

EventSphere uses PostgreSQL transactions and pessimistic row-level locking.

```sql
SELECT *
FROM events
WHERE id = :event_id
FOR UPDATE;
```

The booking workflow:

1. Lock the requested event row.
2. Verify that the event has not started.
3. Check available ticket inventory.
4. Validate the requested quantity.
5. Decrement available seats.
6. Create a booking with a price snapshot.
7. Commit the transaction.

If any operation fails, the transaction rolls back.

### 2. Safe Booking Cancellation

Cancellation also uses transactional locking.

- Only the booking owner can cancel.
- Only confirmed bookings can be cancelled.
- Started events cannot be cancelled.
- Duplicate cancellations are rejected.
- Seats are restored transactionally.

### 3. Database Integrity

PostgreSQL constraints enforce important business rules:

- Unique user email addresses.
- Unique event codes.
- Non-negative ticket prices.
- Non-negative available seats.
- Available seats cannot exceed total seats.
- Booking quantity must be greater than zero.

---

## 🏗️ System Architecture

<div align="center">

```mermaid
flowchart TB
    U["👤 Customer / Admin"]
    FE["⚛️ React + TypeScript Frontend"]
    API["⚡ FastAPI REST API"]
    AUTH["🔐 JWT Authentication"]
    ROUTER["📡 API Routers"]
    SERVICE["⚙️ Business Services"]
    DB["🐘 PostgreSQL Database"]
    LOCK["🔒 Transactional Row Locking"]

    U --> FE
    FE --> API
    API --> AUTH
    AUTH --> ROUTER
    ROUTER --> SERVICE
    SERVICE --> LOCK
    LOCK --> DB
```

</div>

### 📁 Project Structure

```text
EventSphere/
│
├── backend/
│   ├── app/
│   │   ├── core/
│   │   ├── database/
│   │   ├── models/
│   │   ├── routers/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── cli.py
│   │   └── main.py
│   │
│   ├── alembic/
│   ├── tests/
│   │   ├── unit/
│   │   ├── integration/
│   │   └── concurrency/
│   │
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── types/
│   │   └── utils/
│   │
│   └── tests/
│
├── prompts/
├── reports/
├── screenshots/
│
├── docker-compose.yml
└── README.md
```

---

## 🧰 Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite |
| Styling | Tailwind CSS, Framer Motion |
| UI Icons | Lucide React |
| Routing | React Router |
| API Client | Axios |
| Backend | Python 3.12, FastAPI, Uvicorn |
| Database | PostgreSQL 16 |
| ORM | SQLAlchemy 2.x |
| Migrations | Alembic |
| Validation | Pydantic v2 |
| Authentication | JWT, bcrypt |
| Backend Testing | Pytest, HTTPX |
| Frontend Testing | Vitest, React Testing Library |
| Infrastructure | Docker Compose |

---

## 🔌 API Reference

Base URL:

```text
http://localhost:8000
```

Interactive API documentation:

```text
http://localhost:8000/docs
```

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | Authenticated |
| GET | `/api/events` | Public |
| GET | `/api/events/search` | Public |
| GET | `/api/events/{id}` | Public |
| GET | `/api/events/admin/all` | Admin |
| POST | `/api/events` | Admin |
| PUT | `/api/events/{id}` | Admin |
| DELETE | `/api/events/{id}` | Admin |
| POST | `/api/events/{id}/add-seats` | Admin |
| POST | `/api/events/{id}/book` | Authenticated |
| GET | `/api/bookings/me` | Authenticated |
| POST | `/api/bookings/{id}/cancel` | Booking Owner |

---

## 🗄️ Database Design

EventSphere uses three primary relational tables.

**Users**
- User identity and profile information.
- Unique email address.
- Securely hashed password.
- Administrator role.

**Events**
- Unique event code.
- Event name, venue and category.
- Event date and time.
- Ticket price.
- Total and available seats.

**Bookings**
- User and event relationships.
- Ticket quantity.
- Booking-time price snapshot.
- Booking timestamp.
- Confirmation and cancellation status.

Database migrations are managed using Alembic.

---

## 💻 Installation & Setup

### Prerequisites

- Python 3.12+
- Node.js and npm
- Docker Desktop
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/chandramouli9392/EventSphere-Incubyte.git

cd EventSphere-Incubyte
```

### 2. Start PostgreSQL

```bash
docker compose up -d
```

Ensure the application and test databases exist. If necessary, create the test database:

```bash
docker exec -it eventsphere-postgres psql -U eventsphere -d eventsphere -c "CREATE DATABASE eventsphere_test;"
```

### 3. Configure Backend

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate it on Windows:

```powershell
venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create your environment file:

```powershell
Copy-Item .env.example .env
```

Configure a strong, unique `JWT_SECRET_KEY` in `backend/.env`.

### 4. Run Database Migrations

```bash
alembic upgrade head
```

### 5. Create an Administrator

```bash
python -m app.cli create-admin
```

Follow the CLI instructions to provide administrator details securely.

### 6. Start the Backend

```bash
uvicorn app.main:app --reload --port 8000
```

### 7. Start the Frontend

Open another terminal:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Start development server:

```bash
npm run dev
```

Open:

```text
http://localhost:5173
```

---

## 🧪 Testing

### Backend Tests

```bash
cd backend
pytest -v
```

Backend test coverage includes:

- Authentication and authorization.
- Password hashing and JWT validation.
- Event creation and management.
- Booking business rules.
- Cancellation and inventory restoration.
- Concurrent booking and cancellation.
- Configuration and security validation.

**Latest recorded backend result:** 37 tests passed.

### Frontend Tests

```bash
cd frontend
npm test
```

### Production Build

```bash
npm run build
```

Frontend automated tests and production build should be independently verified before treating the final submission as complete.

---

## 📸 Application Screenshots

Screenshots will be added here as the final application captures become available.

| Application Area | Screenshot |
|---|---|
| Home / Event Discovery | To be added |
| Registration / Login | To be added |
| Event Details / Booking | To be added |
| My Bookings | To be added |
| Admin Dashboard | To be added |

---

## 🤖 AI Usage

**AI Tool:** Google Antigravity AI Agent

AI assistance was used during the development process for:

**Architecture & Planning**
- Modular backend architecture.
- Database model and relationship planning.
- Frontend component organization.
- API structure and business-rule implementation.

**Development Assistance**
- FastAPI routes and service-layer scaffolding.
- SQLAlchemy models and Alembic migrations.
- JWT authentication and authorization.
- Transactional booking and cancellation logic.
- React and TypeScript component development.

**Testing Assistance**
- Pytest unit and integration test development.
- Concurrency test development.
- Vitest and React Testing Library test development.

**Documentation**
- README organization.
- Technical documentation.
- Setup and testing instructions.

### Human Review

The implementation and business rules require direct validation through application execution and automated testing. AI-generated code was used as development assistance, not as a substitute for verification.

---

## 🎯 Assessment Focus

| Requirement | Implementation |
|---|---|
| Secure Authentication | JWT + bcrypt |
| Role-Based Access | Customer / Admin |
| Persistent Storage | PostgreSQL |
| Event Management | CRUD operations |
| Ticket Quantity Booking | Implemented |
| Inventory Integrity | Transactional locking |
| Cancellation | Owner validation |
| Seat Restoration | Transactional update |
| Backend Tests | Pytest |
| Frontend Tests | Vitest + RTL |
| Database Migrations | Alembic |

---

<div align="center">

### 🌌 Built for Reliable Event Experiences

**EventSphere — Discover. Book. Experience.**

<br/>

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:00D4FF,50:0057B8,100:090979&height=120&section=footer" width="100%" />

</div>
