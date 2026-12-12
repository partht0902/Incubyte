import { BadRequestError, ConflictError, NotFoundError } from '../../src/errors/AppError';
import type {
  CreateEventRepoInput,
  EventCategory,
  EventRecord,
  IEventRepository,
  PaginatedEvents,
  UpdateEventRepoInput,
} from '../../src/repositories/event.repository';
import { EventService } from '../../src/services/event.service';
import type { Clock } from '../../src/utils/clock';

class FakeClock implements Clock {
  constructor(private current: Date) {}
  now(): Date {
    return new Date(this.current.getTime());
  }
}

class FakeEventRepository implements IEventRepository {
  public events: EventRecord[] = [];
  public confirmedBookingsByEvent = new Map<string, number>();
  private seq = 1;

  findById(id: string): Promise<EventRecord | null> {
    return Promise.resolve(this.events.find((e) => e.id === id) ?? null);
  }

  findByCode(code: string): Promise<EventRecord | null> {
    return Promise.resolve(this.events.find((e) => e.code === code) ?? null);
  }

  create(input: CreateEventRepoInput): Promise<EventRecord> {
    const now = new Date('2026-12-12T00:00:00.000Z');
    const record: EventRecord = {
      id: `evt-${this.seq++}`,
      code: input.code,
      name: input.name,
      venue: input.venue,
      category: input.category,
      startsAt: input.startsAt,
      ticketPrice: input.ticketPrice,
      totalSeats: input.totalSeats,
      seatsAvailable: input.totalSeats,
      createdAt: now,
      updatedAt: now,
    };
    this.events.push(record);
    return Promise.resolve(record);
  }

  listUpcoming(params: { now: Date; page: number; limit: number }): Promise<PaginatedEvents> {
    const filtered = this.events
      .filter((e) => e.startsAt.getTime() > params.now.getTime())
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

    const start = (params.page - 1) * params.limit;
    const items = filtered.slice(start, start + params.limit);
    return Promise.resolve({
      items,
      total: filtered.length,
      page: params.page,
      limit: params.limit,
      totalPages: Math.max(1, Math.ceil(filtered.length / params.limit)),
    });
  }

  update(id: string, input: UpdateEventRepoInput): Promise<EventRecord> {
    const idx = this.events.findIndex((e) => e.id === id);
    if (idx === -1) {
      throw new Error('Not found');
    }
    const existing = this.events[idx]!;
    const updated: EventRecord = {
      ...existing,
      ...input,
      updatedAt: new Date('2026-12-12T01:00:00.000Z'),
    };
    this.events[idx] = updated;
    return Promise.resolve(updated);
  }

  hasConfirmedBookings(eventId: string): Promise<boolean> {
    return Promise.resolve((this.confirmedBookingsByEvent.get(eventId) ?? 0) > 0);
  }

  delete(id: string): Promise<void> {
    this.events = this.events.filter((e) => e.id !== id);
    return Promise.resolve();
  }

  search(params: {
    now: Date;
    q?: string;
    venue?: string;
    category?: EventCategory;
    from?: Date;
    to?: Date;
    minPrice?: number;
    maxPrice?: number;
    page: number;
    limit: number;
  }): Promise<PaginatedEvents> {
    const filtered = this.events
      .filter((e) => e.startsAt.getTime() > params.now.getTime())
      .filter((e) => !params.q || e.name.toLowerCase().includes(params.q.toLowerCase()))
      .filter((e) => !params.venue || e.venue.toLowerCase().includes(params.venue.toLowerCase()))
      .filter((e) => !params.category || e.category === params.category)
      .filter((e) => !params.from || e.startsAt.getTime() >= params.from.getTime())
      .filter((e) => !params.to || e.startsAt.getTime() <= params.to.getTime())
      .filter((e) => params.minPrice === undefined || e.ticketPrice >= params.minPrice)
      .filter((e) => params.maxPrice === undefined || e.ticketPrice <= params.maxPrice)
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

    const start = (params.page - 1) * params.limit;
    const items = filtered.slice(start, start + params.limit);
    return Promise.resolve({
      items,
      total: filtered.length,
      page: params.page,
      limit: params.limit,
      totalPages: Math.max(1, Math.ceil(filtered.length / params.limit)),
    });
  }

  addSeats(id: string, seats: number): Promise<EventRecord | null> {
    const evt = this.events.find((e) => e.id === id);
    if (!evt) {
      return Promise.resolve(null);
    }
    evt.totalSeats += seats;
    evt.seatsAvailable += seats;
    evt.updatedAt = new Date('2026-12-12T02:00:00.000Z');
    return Promise.resolve(evt);
  }
}

describe('EventService', () => {
  const fixedNow = new Date('2026-12-12T12:00:00.000Z');
  let repo: FakeEventRepository;
  let clock: FakeClock;
  let service: EventService;

  const baseInput = {
    code: '  rock-2026  ',
    name: 'Rock Night',
    venue: 'Arena',
    category: 'CONCERT' as EventCategory,
    startsAt: new Date('2026-12-20T18:00:00.000Z'),
    ticketPrice: 150000,
    totalSeats: 100,
  };

  beforeEach(() => {
    repo = new FakeEventRepository();
    clock = new FakeClock(fixedNow);
    service = new EventService(repo, clock);
  });

  describe('create', () => {
    it('normalizes event code and sets seatsAvailable equal to totalSeats', async () => {
      const created = await service.create(baseInput);

      expect(created.code).toBe('ROCK-2026');
      expect(created.totalSeats).toBe(100);
      expect(created.seatsAvailable).toBe(100);
    });

    it('rejects duplicate event code (case/whitespace insensitive) with 409 EVENT_CODE_TAKEN', async () => {
      await service.create(baseInput);

      await expect(
        service.create({ ...baseInput, code: 'ROCK-2026', name: 'Another' }),
      ).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_CODE_TAKEN',
      });
      expect(repo.events).toHaveLength(1);
    });

    it('rejects creating an event in the past or at current clock time with 400', async () => {
      await expect(
        service.create({ ...baseInput, startsAt: new Date('2026-12-12T12:00:00.000Z') }),
      ).rejects.toBeInstanceOf(BadRequestError);

      await expect(
        service.create({ ...baseInput, startsAt: new Date('2026-12-12T11:59:59.000Z') }),
      ).rejects.toBeInstanceOf(BadRequestError);
    });
  });

  describe('listUpcoming', () => {
    it('returns only upcoming events sorted ascending by startsAt with pagination', async () => {
      repo.events.push(
        {
          id: 'past',
          code: 'PAST',
          name: 'Past',
          venue: 'V',
          category: 'SPORTS',
          startsAt: new Date('2026-12-12T12:00:00.000Z'),
          ticketPrice: 100,
          totalSeats: 10,
          seatsAvailable: 10,
          createdAt: fixedNow,
          updatedAt: fixedNow,
        },
        {
          id: 'later',
          code: 'LATER',
          name: 'Later',
          venue: 'V',
          category: 'CONCERT',
          startsAt: new Date('2026-12-25T10:00:00.000Z'),
          ticketPrice: 100,
          totalSeats: 10,
          seatsAvailable: 10,
          createdAt: fixedNow,
          updatedAt: fixedNow,
        },
        {
          id: 'sooner',
          code: 'SOONER',
          name: 'Sooner',
          venue: 'V',
          category: 'THEATRE',
          startsAt: new Date('2026-12-15T10:00:00.000Z'),
          ticketPrice: 100,
          totalSeats: 10,
          seatsAvailable: 10,
          createdAt: fixedNow,
          updatedAt: fixedNow,
        },
      );

      const page1 = await service.listUpcoming({ page: 1, limit: 1 });
      expect(page1.total).toBe(2);
      expect(page1.totalPages).toBe(2);
      expect(page1.items.map((e) => e.id)).toEqual(['sooner']);

      const page2 = await service.listUpcoming({ page: 2, limit: 1 });
      expect(page2.items.map((e) => e.id)).toEqual(['later']);
    });
  });

  describe('update', () => {
    it('allows partial updates and keeps own normalized code without conflict', async () => {
      const evt = await service.create(baseInput);
      const updated = await service.update(evt.id, { code: ' rock-2026 ', name: 'Updated Rock' });

      expect(updated.name).toBe('Updated Rock');
      expect(updated.code).toBe('ROCK-2026');
    });

    it('rejects changing code to another event code with 409 EVENT_CODE_TAKEN', async () => {
      const evt1 = await service.create(baseInput);
      await service.create({ ...baseInput, code: 'JAZZ-2026', name: 'Jazz' });

      await expect(service.update(evt1.id, { code: ' jazz-2026 ' })).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_CODE_TAKEN',
      });
    });

    it('recalculates seatsAvailable when totalSeats changes and rejects below booked seats', async () => {
      const evt = await service.create({ ...baseInput, totalSeats: 50 });
      // Simulate 20 seats booked -> seatsAvailable = 30
      repo.events[0]!.seatsAvailable = 30;

      await expect(service.update(evt.id, { totalSeats: 19 })).rejects.toMatchObject({
        statusCode: 409,
        code: 'SEATS_BELOW_BOOKED',
      });

      const updated = await service.update(evt.id, { totalSeats: 60 });
      expect(updated.totalSeats).toBe(60);
      expect(updated.seatsAvailable).toBe(40);
    });

    it('throws 404 NotFoundError when updating missing event', async () => {
      await expect(service.update('missing-id', { name: 'X' })).rejects.toBeInstanceOf(
        NotFoundError,
      );
    });
  });

  describe('delete', () => {
    it('rejects deletion with 409 EVENT_HAS_BOOKINGS if confirmed bookings exist', async () => {
      const evt = await service.create(baseInput);
      repo.confirmedBookingsByEvent.set(evt.id, 2);

      await expect(service.delete(evt.id)).rejects.toBeInstanceOf(ConflictError);
      await expect(service.delete(evt.id)).rejects.toMatchObject({
        statusCode: 409,
        code: 'EVENT_HAS_BOOKINGS',
      });
      expect(repo.events).toHaveLength(1);
    });

    it('deletes event when no confirmed bookings exist', async () => {
      const evt = await service.create(baseInput);
      await service.delete(evt.id);
      expect(repo.events).toHaveLength(0);
    });

    it('throws 404 NotFoundError when deleting missing event', async () => {
      await expect(service.delete('missing-id')).rejects.toBeInstanceOf(NotFoundError);
    });
  });

  describe('search', () => {
    beforeEach(() => {
      repo.events.push(
        {
          id: 'past-rock',
          code: 'PAST-ROCK',
          name: 'Rock Classic',
          venue: 'Mumbai Arena',
          category: 'CONCERT',
          startsAt: new Date('2026-12-10T18:00:00.000Z'),
          ticketPrice: 1000,
          totalSeats: 100,
          seatsAvailable: 100,
          createdAt: fixedNow,
          updatedAt: fixedNow,
        },
        {
          id: 'rock-1',
          code: 'ROCK-1',
          name: 'Indie Rock Night',
          venue: 'Mumbai Arena',
          category: 'CONCERT',
          startsAt: new Date('2026-12-15T18:00:00.000Z'),
          ticketPrice: 2000,
          totalSeats: 100,
          seatsAvailable: 100,
          createdAt: fixedNow,
          updatedAt: fixedNow,
        },
        {
          id: 'conf-1',
          code: 'CONF-1',
          name: 'JS Conference',
          venue: 'Bengaluru Center',
          category: 'CONFERENCE',
          startsAt: new Date('2026-12-20T09:00:00.000Z'),
          ticketPrice: 5000,
          totalSeats: 50,
          seatsAvailable: 50,
          createdAt: fixedNow,
          updatedAt: fixedNow,
        },
      );
    });

    it('filters by q, venue, category, inclusive date range, and price range on upcoming events only', async () => {
      const byName = await service.search({ q: 'rock', page: 1, limit: 10 });
      expect(byName.items.map((e) => e.id)).toEqual(['rock-1']);

      const byVenueAndCat = await service.search({
        venue: 'bengaluru',
        category: 'CONFERENCE',
        page: 1,
        limit: 10,
      });
      expect(byVenueAndCat.items.map((e) => e.id)).toEqual(['conf-1']);

      const byDateInclusive = await service.search({
        from: new Date('2026-12-15T18:00:00.000Z'),
        to: new Date('2026-12-15T18:00:00.000Z'),
        page: 1,
        limit: 10,
      });
      expect(byDateInclusive.items.map((e) => e.id)).toEqual(['rock-1']);

      const byPrice = await service.search({ minPrice: 3000, maxPrice: 5000, page: 1, limit: 10 });
      expect(byPrice.items.map((e) => e.id)).toEqual(['conf-1']);

      const empty = await service.search({ q: 'nonexistent', page: 1, limit: 10 });
      expect(empty.items).toEqual([]);
      expect(empty.total).toBe(0);
    });

    it('rejects invalid price or date ranges with 400 BadRequestError', async () => {
      await expect(
        service.search({ minPrice: 5000, maxPrice: 1000, page: 1, limit: 10 }),
      ).rejects.toBeInstanceOf(BadRequestError);

      await expect(
        service.search({
          from: new Date('2026-12-25T00:00:00.000Z'),
          to: new Date('2026-12-20T00:00:00.000Z'),
          page: 1,
          limit: 10,
        }),
      ).rejects.toBeInstanceOf(BadRequestError);
    });
  });

  describe('addSeats', () => {
    it.each([0, -5, 1.5, '3', null, undefined, Number.NaN])(
      'rejects invalid seat count (%p) with 400 INVALID_SEAT_COUNT',
      async (badSeats) => {
        const evt = await service.create(baseInput);
        await expect(service.addSeats(evt.id, badSeats as number)).rejects.toMatchObject({
          statusCode: 400,
          code: 'INVALID_SEAT_COUNT',
        });
      },
    );

    it('throws 404 EVENT_NOT_FOUND when event does not exist', async () => {
      await expect(service.addSeats('missing-id', 10)).rejects.toBeInstanceOf(NotFoundError);
    });

    it('increases both totalSeats and seatsAvailable by seats', async () => {
      const evt = await service.create({ ...baseInput, totalSeats: 50 });
      evt.seatsAvailable = 20;

      const updated = await service.addSeats(evt.id, 15);
      expect(updated.totalSeats).toBe(65);
      expect(updated.seatsAvailable).toBe(35);
    });
  });
});
