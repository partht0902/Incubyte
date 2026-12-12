# Event Ticket Booking System — Design Document

> **Status:** Final  
> **Date:** 2026-12-12  

---

## 1. Architecture Overview

The backend follows strict layered architecture with dependency inversion:

```text
Route -> Controller -> Service -> Repository (Interface) -> Prisma / PostgreSQL
```

- **Routes (`src/routes/`)**: Thin Express routers mapping HTTP verbs/paths to middleware (`authenticate`, `requireRole`, `validate`) and controller methods. Static paths (`GET /api/events/search`) are registered before parameterized paths (`/:id`).
- **Controllers (`src/controllers/`)**: HTTP boundary only. Parses validated `req.body` / `req.query` / `req.params`, calls services, formats responses. Zero business rules.
- **Services (`src/services/`)**: All business logic lives here. Depends on repository interfaces and a `Clock` interface (`now(): Date`) injected via constructor for deterministic unit testing.
- **Repositories (`src/repositories/`)**: Interfaces (`IUserRepository`, `IEventRepository`, `IBookingRepository`) and Prisma implementations (`Prisma*Repository`). Contains only database queries and atomic transactions—no business rules.
- **Error Handling (`src/errors/`, `src/middleware/errorHandler.ts`)**: Single centralized error handler mapping `AppError` subclasses to consistent JSON responses:
  `{ "error": { "code": "STRING_CODE", "message": "Human readable", "details": [...] } }`

---

## 2. Documented Design Decisions & Defaults

### 2.1 Concurrency Strategy
- **Booking (`POST /api/events/:id/book`)**: Executed inside a Prisma transaction (`$transaction`). Performs an atomic conditional SQL update:
  ```sql
  UPDATE "Event"
  SET "seatsAvailable" = "seatsAvailable" - $tickets, "updatedAt" = $now
  WHERE "id" = $eventId AND "seatsAvailable" >= $tickets AND "startsAt" > $now
  ```
  If `0` rows are affected, the service re-reads the event to return the exact domain error (`404 EVENT_NOT_FOUND`, `409 EVENT_ALREADY_STARTED`, or `409 INSUFFICIENT_SEATS`). Otherwise, it inserts the `Booking` row with `unitPrice` snapshotted from the event.
- **Cancellation (`POST /api/bookings/:id/cancel`)**: Executed inside a Prisma transaction. Performs an atomic conditional `updateMany` where `id = bookingId AND status = 'CONFIRMED'`. Only if `count === 1` does it restore `seatsAvailable += booking.tickets`, preventing double-restoration on concurrent cancel requests.
- **Database Constraints**: PostgreSQL `CHECK` constraints enforce `0 <= "seatsAvailable" AND "seatsAvailable" <= "totalSeats"`, `"totalSeats" >= 1`, `"ticketPrice" >= 0`, and `"tickets" >= 1`.

### 2.2 Money Representation
- All monetary values (`ticketPrice`, `unitPrice`, `totalPrice`) are stored as **integer minor units** (paise) in PostgreSQL and exposed as integers in JSON APIs. The frontend formats them for display (`formatCurrency`). Floating-point arithmetic is never used for money.

### 2.3 Event Deletion Policy (Rule 4.6)
- `DELETE /api/events/:id` checks whether the event has any `CONFIRMED` bookings.
- If `CONFIRMED` bookings exist, deletion is rejected with `409 EVENT_HAS_BOOKINGS`.
- If only `CANCELLED` bookings exist (or none), `PrismaEventRepository.delete` removes the historical `CANCELLED` bookings and the event together inside a single transaction so foreign keys do not block valid deletions.

### 2.4 Updating Total Seats Policy (Rule 4.7)
- `PUT /api/events/:id` may update `totalSeats`.
- Let `booked = currentTotalSeats - currentSeatsAvailable`.
- If `newTotalSeats < booked`, reject with `409 SEATS_BELOW_BOOKED`.
- Otherwise, `newSeatsAvailable = newTotalSeats - booked`.

### 2.5 UTC Datetimes & Deterministic Clock
- All timestamps (`startsAt`, `bookedAt`, `cancelledAt`, `createdAt`, `updatedAt`) are stored in PostgreSQL as `timestamptz` (UTC) and serialized as ISO-8601 UTC strings.
- Services receive an injected `Clock` (`now(): Date`) so boundary tests (`startsAt == now`) are deterministic.

### 2.6 Event Code Normalization (Rule 4.1)
- Event `code` is trimmed and uppercased (`code.trim().toUpperCase()`) before uniqueness checks and persistence.

---

## 3. Data Model

- `User`: `id` (uuid), `name`, `email` (unique), `passwordHash`, `role` (`USER | ADMIN`), `createdAt`
- `Event`: `id` (uuid), `code` (unique), `name`, `venue`, `category` (`CONCERT | CONFERENCE | SPORTS | THEATRE`), `startsAt` (timestamptz), `ticketPrice` (Int), `totalSeats` (Int), `seatsAvailable` (Int), `createdAt`, `updatedAt`
- `Booking`: `id` (uuid), `userId` -> `User`, `eventId` -> `Event`, `tickets` (Int), `unitPrice` (Int), `totalPrice` (Int), `bookedAt` (timestamptz), `status` (`CONFIRMED | CANCELLED`), `cancelledAt` (nullable timestamptz)

---

## 4. Test Coverage & Verification Summary

- Backend unit + health suite: **8 suites, 61 tests passing**, `src/services/` coverage **96.19%** (see `docs/coverage-backend.txt`).
- Backend Postgres integration suites (`auth.test.ts`, `events.test.ts`, `eventSearch.test.ts`, `booking.test.ts`, `concurrency.test.ts`): implemented and compiled; run with `npm run test:integration` when Postgres test DB is running.
- Frontend suite: **5 test files, 17 tests passing** (Vitest + React Testing Library).
