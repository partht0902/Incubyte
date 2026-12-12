# Event Ticket Booking System — Design Document

> **Status:** Draft (Step 0 — Plan)  
> **Date:** 2026-12-12  

---

## 1. Architecture Overview

The backend follows strict layered architecture with dependency inversion:

```
Route -> Controller -> Service -> Repository (Interface) -> Prisma / PostgreSQL
```

- **Routes (`src/routes/`)**: Thin Express routers mapping HTTP verbs/paths to middleware (`authenticate`, `requireRole`, `validate`) and controller methods. Route registration order ensures static paths (e.g. `GET /api/events/search`) precede parameterized paths (`GET /api/events/:id`).
- **Controllers (`src/controllers/`)**: HTTP boundary only. Parses validated `req.body` / `req.query` / `req.params`, calls services, formats responses. Zero business rules.
- **Services (`src/services/`)**: All business logic lives here. Depends on repository interfaces and a `Clock` interface (`now(): Date`) injected via constructor for deterministic unit testing.
- **Repositories (`src/repositories/`)**: Interfaces (`IUserRepository`, `IEventRepository`, `IBookingRepository`) and Prisma implementations (`Prisma*Repository`). Contains only database queries and atomic transactions—no business rules.
- **Error Handling (`src/errors/`, `src/middleware/errorHandler.ts`)**: Single centralized error handler mapping `AppError` subclasses to consistent JSON responses:
  `{ "error": { "code": "STRING_CODE", "message": "Human readable", "details": [...] } }`

---

## 2. Documented Design Decisions & Defaults

### 2.1 Concurrency Strategy
- **Booking (`POST /api/events/:id/book`)**: Executed inside a Prisma transaction (`$transaction`). Performs an atomic conditional update:
  ```sql
  UPDATE "Event"
  SET "seatsAvailable" = "seatsAvailable" - $tickets, "updatedAt" = NOW()
  WHERE id = $eventId AND "seatsAvailable" >= $tickets AND "startsAt" > $now
  ```
  If `0` rows are affected, the service re-reads the event to return the exact domain error (`404 EVENT_NOT_FOUND`, `409 EVENT_ALREADY_STARTED`, or `409 INSUFFICIENT_SEATS`). Otherwise, it creates the `Booking` row with `unitPrice` snapshotted from the event.
- **Cancellation (`POST /api/bookings/:id/cancel`)**: Executed inside a Prisma transaction. Performs an atomic conditional update:
  ```sql
  UPDATE "Booking"
  SET status = 'CANCELLED', "cancelledAt" = $now
  WHERE id = $bookingId AND status = 'CONFIRMED'
  ```
  Only if `1` row is updated does it restore `seatsAvailable += booking.tickets` on the event, preventing double-restoration on concurrent cancel requests.
- **Database Constraint**: PostgreSQL `CHECK` constraint enforces `0 <= "seatsAvailable" AND "seatsAvailable" <= "totalSeats"` at the storage layer.

### 2.2 Money Representation
- All monetary values (`ticketPrice`, `unitPrice`, `totalPrice`) are stored as **integer minor units** (e.g., paise) in PostgreSQL and exposed as integers in JSON APIs. The frontend formats them for display. Floating-point arithmetic is never used for money.

### 2.3 Event Deletion Policy (Rule 4.6)
- `DELETE /api/events/:id` checks whether the event has any `CONFIRMED` bookings.
- If `CONFIRMED` bookings exist, deletion is rejected with `409 EVENT_HAS_BOOKINGS`.
- Otherwise (no bookings, or only `CANCELLED` bookings), the event (and any cancelled booking records if applicable, or cascade) is deleted. *(Detail to confirm in implementation: whether cancelled bookings are cascade-deleted or retained; default: cascade-delete cancelled bookings with the event or disallow if any booking exists — TBD in Step 4.)*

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

*(To be finalized in `backend/prisma/schema.prisma` during Step 1.)*

- `User`: `id`, `name`, `email` (unique), `passwordHash`, `role` (`USER | ADMIN`), `createdAt`
- `Event`: `id`, `code` (unique), `name`, `venue`, `category` (`CONCERT | CONFERENCE | SPORTS | THEATRE`), `startsAt`, `ticketPrice` (Int), `totalSeats` (Int), `seatsAvailable` (Int), `createdAt`, `updatedAt`
- `Booking`: `id`, `userId`, `eventId`, `tickets` (Int), `unitPrice` (Int), `totalPrice` (Int), `bookedAt`, `status` (`CONFIRMED | CANCELLED`), `cancelledAt` (nullable)

---

## 4. Test Coverage & Verification Summary

- Target: `>= 90%` on `backend/src/services/`, `>= 80%` overall backend.
- Coverage report will be saved to `docs/coverage-backend.txt` in Step 10.
