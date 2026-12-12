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

  findByUser(_userId: string): Promise<BookingWithEvent[]> {
    return Promise.resolve([]);
  }

  cancelAtomic(_bookingId: string, _userId: string, _now: Date): Promise<CancelAtomicResult> {
    return Promise.resolve({ outcome: 'NOT_FOUND' });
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
});
