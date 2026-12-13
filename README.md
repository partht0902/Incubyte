# Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with strict **Test-Driven Development (TDD)**, clean layered architecture, atomic PostgreSQL concurrency control, and role-based access control.

## 1. Features & Tech Stack

### Features
- **Authentication & RBAC:** Public registration (always `USER`), login with JWT (`bcrypt` password hashing, enumeration-safe `401` errors), and `ADMIN` seeding via script (plus 8 sample upcoming events).
- **Editorial Showcase & Discovery (`/`, `/discover`):** Photo-first upcoming shows showcase, location-based **Shows Near You**, search-aware **What You May Like** recommendations, live autocomplete search dropdown, and a dedicated `/discover` page with category/venue/price filters synced to URL query params.
- **Atomic Ticket Booking:** Ticket stepper (`1..seatsAvailable`), live total calculation, snapshot `unitPrice` at booking time, and race-safe conditional SQL updates inside a PostgreSQL transaction.
- **My Bookings & Cancellation:** View personal bookings newest-first with status chips (`CONFIRMED` / `CANCELLED`), and cancel before event start with atomic seat restoration.
- **Admin Management:** Create, edit, delete (guarded against confirmed bookings), and add seats to events with inline server error feedback.

### Tech Stack
- **Backend (`/backend`):** Node.js 20+, TypeScript (strict), Express, PostgreSQL 16, Prisma ORM, `jsonwebtoken`, `bcrypt`, `zod`, `helmet`, `cors`, `express-rate-limit`, `pino-http`, Jest + Supertest.
- **Frontend (`/frontend`):** Vite, React 18, TypeScript, Tailwind CSS, React Router, TanStack Query, `react-hook-form` + `zod`, Vitest + React Testing Library.
- **Tooling & CI:** Docker Compose (dev + test Postgres), ESLint + Prettier, GitHub Actions CI (`.github/workflows/ci.yml`).

---

## 2. Architecture & Data Model

### Layering
```mermaid
flowchart LR
  R["Express Routes<br/>(auth, validate, rate-limit)"] --> C["Controllers<br/>(HTTP boundary only)"]
  C --> S["Services<br/>(All business rules + Clock)"]
  S --> RI["Repository Interfaces<br/>(Dependency Inversion)"]
  RI --> PR["Prisma Repositories<br/>(Queries & Transactions)"]
  PR --> DB[("PostgreSQL 16")]
```

- **Dependency Inversion:** Services depend on repository interfaces (`IUserRepository`, `IEventRepository`, `IBookingRepository`) and a `Clock` interface (`now(): Date`). Unit tests inject in-memory fakes and a deterministic clock; production and integration tests inject Prisma repositories.
- **Data Model:** `User` (`id`, `name`, `email`, `passwordHash`, `role`), `Event` (`id`, `code`, `name`, `venue`, `category`, `startsAt`, `ticketPrice`, `totalSeats`, `seatsAvailable`), and `Booking` (`id`, `userId`, `eventId`, `tickets`, `unitPrice`, `totalPrice`, `bookedAt`, `status`, `cancelledAt`) with PostgreSQL `CHECK` constraints (`0 <= seatsAvailable <= totalSeats`, `tickets >= 1`).

---

## 3. Setup & Running Locally

### Prerequisites
- Node.js 20+ and npm
- Docker & Docker Compose

### 1. Start PostgreSQL (Dev & Test)
```bash
docker compose up -d
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` at the repository root **and** inside `backend/` so Prisma CLI picks up `DATABASE_URL`:
```bash
cp .env.example .env
cp .env.example backend/.env
```

Default seeded admin credentials from `.env.example`:
- **Email:** `admin@example.com`
- **Password:** `AdminPassword123!`

### 3. Backend Setup, Migrations & Seed
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
npm run dev
```
The backend API runs at `http://localhost:4000`.

### 4. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
The frontend dev server runs at `http://localhost:5173` and proxies `/api` to `http://localhost:4000`.

---

## 4. API Reference

All routes except `/api/health`, `/api/auth/register`, and `/api/auth/login` require `Authorization: Bearer <jwt>`.

| Method | Path | Access | Request Body / Query | Responses & Error Codes |
|---|---|---|---|---|
| `GET` | `/api/health` | Public | — | `200 { status: "ok" }` |
| `POST` | `/api/auth/register` | Public | `{ name, email, password }` | `201 { user }`, `400 VALIDATION_ERROR`, `409 EMAIL_TAKEN` |
| `POST` | `/api/auth/login` | Public | `{ email, password }` | `200 { token, user }`, `401 INVALID_CREDENTIALS` |
| `GET` | `/api/events` | Auth | `?page=1&limit=12` | `200 { items, total, page, limit, totalPages }`, `401` |
| `GET` | `/api/events/search` | Auth | `?q&venue&category&from&to&minPrice&maxPrice&page&limit` | `200 { items, ... }`, `400 VALIDATION_ERROR / INVALID_PRICE_RANGE / INVALID_DATE_RANGE` |
| `POST` | `/api/events` | `ADMIN` | `{ code, name, venue, category, startsAt, ticketPrice, totalSeats }` | `201 { event }`, `400 INVALID_EVENT_DATE`, `403`, `409 EVENT_CODE_TAKEN` |
| `PUT` | `/api/events/:id` | `ADMIN` | Partial event fields | `200 { event }`, `403`, `404 EVENT_NOT_FOUND`, `409 EVENT_CODE_TAKEN / SEATS_BELOW_BOOKED` |
| `DELETE` | `/api/events/:id` | `ADMIN` | — | `204`, `403`, `404 EVENT_NOT_FOUND`, `409 EVENT_HAS_BOOKINGS` |
| `POST` | `/api/events/:id/add-seats` | `ADMIN` | `{ seats }` | `200 { event }`, `400 INVALID_SEAT_COUNT`, `403`, `404 EVENT_NOT_FOUND` |
| `POST` | `/api/events/:id/book` | Auth | `{ tickets }` | `201 { booking }`, `400 INVALID_TICKET_COUNT`, `404 EVENT_NOT_FOUND`, `409 INSUFFICIENT_SEATS / EVENT_ALREADY_STARTED` |
| `GET` | `/api/bookings/me` | Auth | — | `200 { bookings }`, `401` |
| `POST` | `/api/bookings/:id/cancel` | Auth (Owner) | — | `200 { booking }`, `403 NOT_BOOKING_OWNER`, `404 BOOKING_NOT_FOUND`, `409 EVENT_ALREADY_STARTED / ALREADY_CANCELLED` |

Error payload format:
```json
{
  "error": {
    "code": "STRING_CODE",
    "message": "Human readable message",
    "details": []
  }
}
```

---

## 5. Design Decisions

- **Concurrency Strategy:** Booking executes an atomic conditional SQL update (`UPDATE "Event" SET "seatsAvailable" = "seatsAvailable" - $n WHERE id = $id AND "seatsAvailable" >= $n AND "startsAt" > $now`) inside a Prisma transaction, followed by booking creation. Cancellation uses an atomic conditional transition (`status = 'CONFIRMED' -> 'CANCELLED'`) before incrementing `seatsAvailable`.
- **Money as Integers:** All prices (`ticketPrice`, `unitPrice`, `totalPrice`) are stored and transmitted as integer minor units (paise) and formatted only in the UI.
- **Delete Policy (Rule 4.6):** Events with any `CONFIRMED` booking return `409 EVENT_HAS_BOOKINGS`; events with only `CANCELLED` bookings delete those historical records alongside the event in a transaction.
- **Seat-Update Policy (Rule 4.7):** Reducing `totalSeats` below already-booked seats (`totalSeats - seatsAvailable`) returns `409 SEATS_BELOW_BOOKED`; valid updates recalculate `seatsAvailable = newTotal - booked`.
- **UTC Datetimes:** All timestamps are stored as `timestamptz` in UTC and compared against an injected `Clock`.

---

## 6. Testing & TDD Approach

### Running Tests
```bash
# Backend unit tests
cd backend && npm run test:unit

# Backend integration tests (requires Docker Postgres test DB running on port 5433)
cd backend && npx prisma migrate deploy && npm run test:integration

# Backend coverage
cd backend && npm run test:coverage

# Frontend tests
cd frontend && npm test
```

### TDD Commit Pattern
Every backend and frontend feature follows strict **Red -> Green -> Refactor**:
1. `test:` — Write failing tests first and verify they fail for the expected reason.
2. `feat:` / `fix:` — Write the minimum implementation to make tests pass.
3. `refactor:` / `style:` — Clean up while keeping all tests green.

### Test Report
**Backend (`npm run test:coverage` — unit + Postgres integration + concurrency):**
```text
Test Suites: 13 passed, 13 total
Tests:       82 passed, 82 total
Overall coverage:       93.69% Stmts | 77.98% Branch | 98.66% Funcs | 93.69% Lines
src/services/ coverage: 96.19% Stmts | 92.00% Branch | 100.0% Funcs | 96.19% Lines
```
*(Full coverage table saved in [docs/coverage-backend.txt](docs/coverage-backend.txt).)*

**Frontend (`vitest run`):**
```text
Test Files: 5 passed (5)
Tests:      19 passed (19)
```

---

## 7. Screenshots

### Authentication
| Login | Register |
|---|---|
| ![Login](docs/screenshots/login.png) | ![Register](docs/screenshots/register.png) |

### User Experience
- **Upcoming Shows Hero & Showcase:**
  ![Dashboard](docs/screenshots/dashboard.png)
- **Full Dashboard (Upcoming, Shows Near Me, What You May Like):**
  ![Dashboard Full](docs/screenshots/dashboard-full.png)
- **Live Search Autocomplete & Event Details:**
  | Search Autocomplete | Event Details Modal |
  |---|---|
  | ![Search Autocomplete](docs/screenshots/search-autocomplete.png) | ![Event Details](docs/screenshots/event-details.png) |
- **Ticket Booking, Discover Catalog & My Bookings:**
  | Booking Modal | Discover & Filter | My Bookings |
  |---|---|---|
  | ![Booking Modal](docs/screenshots/booking-modal.png) | ![Discover](docs/screenshots/discover.png) | ![My Bookings](docs/screenshots/my-bookings.png) |

### Admin Experience
| Admin Events Table | Create Event Modal |
|---|---|
| ![Admin Events](docs/screenshots/admin-events.png) | ![Create Event Modal](docs/screenshots/admin-create-modal.png) |

---

## 8. My AI Usage

### AI Tools Used
- **Gemini (Antigravity):** Primary pair-programming assistant used throughout this project across architecture planning, strict Red-Green-Refactor TDD implementation, debugging, and documentation.
- **Antigravity Subagents (`image-generator` / `browser`):** Used to generate bespoke event category photography (`frontend/public/images/*.jpg`) and automate Chrome DevTools verification and screenshot capture across both Admin and User journeys.

### How I Used AI (Concrete Examples)
1. **Architecture & Step-by-Step TDD Planning:** Used Antigravity to validate the `Route -> Controller -> Service -> Repository -> Prisma` layering, define dependency-inverted repository interfaces (`IUserRepository`, `IEventRepository`, `IBookingRepository`) and a `Clock` abstraction, and plan edge-case tests before writing code.
2. **Backend TDD & Concurrency Control:** Drafted failing unit tests (in-memory fakes) and integration tests (Supertest + PostgreSQL) first for every feature, then implemented services and atomic SQL transactions (`UPDATE "Event" ... WHERE "seatsAvailable" >= $tickets AND "startsAt" > $now` for booking, and conditional `CONFIRMED -> CANCELLED` transitions for cancellation).
3. **Frontend Component & UX Iteration:** Used Antigravity to scaffold Vite + React + Tailwind + Vitest, write RTL tests for form validation, route guards, stepper bounds, and search autocomplete, and iterate on the layout (moving from a basic grid to a fixed dark left navigation rail, warm editorial canvas, photo-first event cards, location-based "Shows Near You", and a dedicated `/discover` catalog).
4. **Debugging & E2E Verification:** Used the Chrome DevTools browser subagent to walk through Admin login, Create Event modal, User registration/login, search autocomplete, Event Details, Booking modal, Discover, and My Bookings with zero console errors.

### Issues Caught & Corrected
- **Jest TypeScript config:** `jest.config.ts` failed without `ts-node`; switched to `jest.config.cjs` so Jest runs with zero extra config dependencies.
- **Strict ESLint type safety:** `eslint` (`recommendedTypeChecked`) flagged `any` assignments in `validate.ts` and `jwt.ts`; refactored `validate.ts` to use `ZodType<unknown>` and a shared `parseRequestPart` helper, and narrowed `jwt.verify` payload types safely.
- **Vite environment types:** `tsc -b` flagged missing `ImportMeta.env` definitions; added `frontend/src/vite-env.d.ts`.
- **Prisma CLI `.env` resolution & silent 500 diagnostics:** Running `npx prisma migrate deploy` inside `backend/` required `.env` inside `backend/` (documented in Setup), and `errorHandler.ts` initially returned `500` without logging unhandled DB errors when Docker was stopped — added server-side logging for non-`AppError` exceptions.
- **UI/UX refinement:** Initial UI drafts looked too plain/text-heavy and included unnecessary `From`/`To` date boxes on the landing page; directed the redesign toward photo-led cards, a separate `/discover` route, location-based recommendations, and live search suggestions.

### Reflection on Workflow Impact
Using AI with strict **Red-Green-Refactor** commit discipline kept the workflow fast without sacrificing correctness or architecture. Having failing unit and integration tests written before implementation caught boundary and type issues early, while keeping business logic isolated behind repository interfaces allowed deterministic testing even before PostgreSQL containers were started. Reviewing every generated file, running real Postgres concurrency tests, and visually verifying the live app in Chrome ensured the final system remained fully under human direction and verification.

---

## 9. Live Link

*(Not deployed yet — optional Step 19.)*
