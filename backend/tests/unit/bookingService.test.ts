import { ConflictError, NotFoundError } from '../../src/errors/AppError';
import type {
  BookAtomicInput,
  BookAtomicResult,
  BookingRecord,
  BookingWithEvent,
  CancelAtomicResult,
  IBookingRepository,
} from '../../src/repositories/booking.repository';
import type { EventRecord } from '../../src/repositories/event.repository';
import { BookingService } from '../../src/services/booking.service';
import type { Clock } from '../../src/utils/clock';

class FakeClock implements Clock {
  constructor(private current: Date) {}
  now(): Date {
    return new Date(this.current.getTime());
  }
}

class FakeBookingRepository implements IBookingRepository {
  public events: EventRecord[] = [];
  public bookings: BookingRecord[] = [];
  private seq = 1;

  bookAtomic(input: BookAtomicInput): Promise<BookAtomicResult> {
    const event = this.events.find((e) => e.id === input.eventId);
    if (!event) {
      return Promise.resolve({ outcome: 'NOT_FOUND' });
    }
    if (event.startsAt.getTime() <= input.now.getTime()) {
      return Promise.resolve({ outcome: 'ALREADY_STARTED' });
    }
    if (event.seatsAvailable < input.tickets) {
      return Promise.resolve({ outcome: 'INSUFFICIENT_SEATS' });
    }

    event.seatsAvailable -= input.tickets;
    const booking: BookingRecord = {
      id: `bkg-${this.seq++}`,
      userId: input.userId,
      eventId: input.eventId,
      tickets: input.tickets,
      unitPrice: event.ticketPrice,
      totalPrice: event.ticketPrice * input.tickets,
      bookedAt: input.now,
      status: 'CONFIRMED',
      cancelledAt: null,
    };
    this.bookings.push(booking);
    return Promise.resolve({ outcome: 'BOOKED', booking });
  }

  findByUser(userId: string): Promise<BookingWithEvent[]> {
    const result = this.bookings
      .filter((b) => b.userId === userId)
      .sort((a, b) => b.bookedAt.getTime() - a.bookedAt.getTime())
      .map((b) => {
        const evt = this.events.find((e) => e.id === b.eventId)!;
        return {
          ...b,
          event: {
            id: evt.id,
            code: evt.code,
            name: evt.name,
            venue: evt.venue,
            category: evt.category,
            startsAt: evt.startsAt,
          },
        };
      });
    return Promise.resolve(result);
  }

  cancelAtomic(bookingId: string, userId: string, now: Date): Promise<CancelAtomicResult> {
    const booking = this.bookings.find((b) => b.id === bookingId);
    if (!booking) {
      return Promise.resolve({ outcome: 'NOT_FOUND' });
    }
    if (booking.userId !== userId) {
      return Promise.resolve({ outcome: 'NOT_OWNER' });
    }
    const event = this.events.find((e) => e.id === booking.eventId)!;
    if (event.startsAt.getTime() <= now.getTime()) {
      return Promise.resolve({ outcome: 'ALREADY_STARTED' });
    }
    if (booking.status === 'CANCELLED') {
      return Promise.resolve({ outcome: 'ALREADY_CANCELLED' });
    }

    booking.status = 'CANCELLED';
    booking.cancelledAt = now;
    event.seatsAvailable += booking.tickets;
    return Promise.resolve({ outcome: 'CANCELLED', booking });
  }
}

describe('BookingService.book', () => {
  const fixedNow = new Date('2026-12-12T12:00:00.000Z');
  let repo: FakeBookingRepository;
  let service: BookingService;
  let upcomingEvent: EventRecord;

  beforeEach(() => {
    repo = new FakeBookingRepository();
    service = new BookingService(repo, new FakeClock(fixedNow));
    upcomingEvent = {
      id: 'evt-1',
      code: 'ROCK-1',
      name: 'Rock Concert',
      venue: 'Main Arena',
      category: 'CONCERT',
      startsAt: new Date('2026-12-20T18:00:00.000Z'),
      ticketPrice: 150000,
      totalSeats: 10,
      seatsAvailable: 5,
      createdAt: fixedNow,
      updatedAt: fixedNow,
    };
    repo.events.push(upcomingEvent);
  });

  it.each([0, -1, 1.5, '2', null, undefined, Number.NaN])(
    'rejects invalid ticket count (%p) with 400 INVALID_TICKET_COUNT without changing seats',
    async (badTickets) => {
      await expect(
        service.book({
          userId: 'user-1',
          eventId: upcomingEvent.id,
          tickets: badTickets as number,
        }),
      ).rejects.toMatchObject({
        statusCode: 400,
        code: 'INVALID_TICKET_COUNT',
      });

      expect(upcomingEvent.seatsAvailable).toBe(5);
      expect(repo.bookings).toHaveLength(0);
    },
  );

  it('throws 404 EVENT_NOT_FOUND for nonexistent event', async () => {
    await expect(
      service.book({ userId: 'user-1', eventId: 'missing', tickets: 1 }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('throws 409 EVENT_ALREADY_STARTED when startsAt <= now (including exact boundary)', async () => {
    upcomingEvent.startsAt = new Date(fixedNow.getTime());

    await expect(
      service.book({ userId: 'user-1', eventId: upcomingEvent.id, tickets: 1 }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'EVENT_ALREADY_STARTED',
    });
    expect(upcomingEvent.seatsAvailable).toBe(5);
  });

  it('throws 409 INSUFFICIENT_SEATS when requesting more than available or when sold out', async () => {
    await expect(
      service.book({ userId: 'user-1', eventId: upcomingEvent.id, tickets: 6 }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(upcomingEvent.seatsAvailable).toBe(5);

    upcomingEvent.seatsAvailable = 0;
    await expect(
      service.book({ userId: 'user-1', eventId: upcomingEvent.id, tickets: 1 }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'INSUFFICIENT_SEATS',
    });
  });

  it('books exact remaining seats, decrements seatsAvailable to 0, and snapshots price', async () => {
    const booking = await service.book({
      userId: 'user-1',
      eventId: upcomingEvent.id,
      tickets: 5,
    });

    expect(booking).toEqual({
      id: 'bkg-1',
      userId: 'user-1',
      eventId: 'evt-1',
      tickets: 5,
      unitPrice: 150000,
      totalPrice: 750000,
      bookedAt: fixedNow,
      status: 'CONFIRMED',
      cancelledAt: null,
    });
    expect(upcomingEvent.seatsAvailable).toBe(0);

    // Later event price change must not alter existing booking
    upcomingEvent.ticketPrice = 200000;
    expect(repo.bookings[0]?.unitPrice).toBe(150000);
    expect(repo.bookings[0]?.totalPrice).toBe(750000);
  });

  describe('listMyBookings', () => {
    it('returns only the caller bookings sorted newest first with event summary', async () => {
      const clock = new FakeClock(new Date('2026-12-12T10:00:00.000Z'));
      const svcEarly = new BookingService(repo, clock);
      await svcEarly.book({ userId: 'user-1', eventId: upcomingEvent.id, tickets: 1 });

      const svcLate = new BookingService(
        repo,
        new FakeClock(new Date('2026-12-12T11:00:00.000Z')),
      );
      await svcLate.book({ userId: 'user-1', eventId: upcomingEvent.id, tickets: 2 });
      await svcLate.book({ userId: 'user-2', eventId: upcomingEvent.id, tickets: 1 });

      const user1Bookings = await service.listMyBookings('user-1');
      expect(user1Bookings).toHaveLength(2);
      expect(user1Bookings.map((b) => b.tickets)).toEqual([2, 1]);
      expect(user1Bookings[0]?.event.code).toBe('ROCK-1');
    });
  });

  describe('cancel', () => {
    it('throws 404 BOOKING_NOT_FOUND for missing booking', async () => {
      await expect(service.cancel('missing-id', 'user-1')).rejects.toMatchObject({
        statusCode: 404,
        code: 'BOOKING_NOT_FOUND',
      });
    });

    it('throws 403 NOT_BOOKING_OWNER when another user tries to cancel', async () => {
      const b = await service.book({ userId: 'user-1', eventId: upcomingEvent.id, tickets: 2 });

      await expect(service.cancel(b.id, 'user-2')).rejects.toMatchObject({
        statusCode: 403,
        code: 'NOT_BOOKING_OWNER',
      });
      expect(upcomingEvent.seatsAvailable).toBe(3);
    });

    it('throws 409 EVENT_ALREADY_STARTED when startsAt <= now (including exact boundary)', async () => {
      const b = await service.book({ userId: 'user-1', eventId: upcomingEvent.id, tickets: 2 });
      upcomingEvent.startsAt = new Date(fixedNow.getTime());

      await expect(service.cancel(b.id, 'user-1')).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_ALREADY_STARTED',
      });
      expect(upcomingEvent.seatsAvailable).toBe(3);
    });

    it('cancels booking, restores seats, and rejects double cancel with 409 ALREADY_CANCELLED', async () => {
      const b = await service.book({ userId: 'user-1', eventId: upcomingEvent.id, tickets: 2 });
      expect(upcomingEvent.seatsAvailable).toBe(3);

      const cancelled = await service.cancel(b.id, 'user-1');
      expect(cancelled.status).toBe('CANCELLED');
      expect(cancelled.cancelledAt).toEqual(fixedNow);
      expect(upcomingEvent.seatsAvailable).toBe(5);

      await expect(service.cancel(b.id, 'user-1')).rejects.toMatchObject({
        statusCode: 409,
        code: 'ALREADY_CANCELLED',
      });
      expect(upcomingEvent.seatsAvailable).toBe(5);
    });
  });
});
