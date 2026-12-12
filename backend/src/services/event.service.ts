import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError';
import type {
  EventCategory,
  EventRecord,
  IEventRepository,
  PaginatedEvents,
  UpdateEventRepoInput,
} from '../repositories/event.repository';
import type { Clock } from '../utils/clock';

export interface CreateEventInput {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPrice: number;
  totalSeats: number;
}

export interface UpdateEventInput {
  code?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  startsAt?: Date;
  ticketPrice?: number;
  totalSeats?: number;
}

export interface SearchEventsInput {
  q?: string;
  venue?: string;
  category?: EventCategory;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
  page: number;
  limit: number;
}

function normalizeEventCode(code: string): string {
  return code.trim().toUpperCase();
}

export class EventService {
  constructor(
    private readonly eventRepo: IEventRepository,
    private readonly clock: Clock,
  ) {}

  async create(input: CreateEventInput): Promise<EventRecord> {
    if (input.startsAt.getTime() <= this.clock.now().getTime()) {
      throw new BadRequestError('INVALID_EVENT_DATE', 'Event start time must be in the future');
    }

    const normalizedCode = normalizeEventCode(input.code);
    const existing = await this.eventRepo.findByCode(normalizedCode);
    if (existing) {
      throw new ConflictError('EVENT_CODE_TAKEN', `Event code '${normalizedCode}' is already in use`);
    }

    return this.eventRepo.create({
      code: normalizedCode,
      name: input.name.trim(),
      venue: input.venue.trim(),
      category: input.category,
      startsAt: input.startsAt,
      ticketPrice: input.ticketPrice,
      totalSeats: input.totalSeats,
    });
  }

  async listUpcoming(params: { page: number; limit: number }): Promise<PaginatedEvents> {
    return this.eventRepo.listUpcoming({
      now: this.clock.now(),
      page: params.page,
      limit: params.limit,
    });
  }

  async search(input: SearchEventsInput): Promise<PaginatedEvents> {
    if (
      input.minPrice !== undefined &&
      input.maxPrice !== undefined &&
      input.minPrice > input.maxPrice
    ) {
      throw new BadRequestError(
        'INVALID_PRICE_RANGE',
        'minPrice cannot be greater than maxPrice',
      );
    }

    if (input.from && input.to && input.from.getTime() > input.to.getTime()) {
      throw new BadRequestError('INVALID_DATE_RANGE', 'from date cannot be after to date');
    }

    return this.eventRepo.search({
      ...input,
      q: input.q?.trim() || undefined,
      venue: input.venue?.trim() || undefined,
      now: this.clock.now(),
    });
  }

  async update(id: string, input: UpdateEventInput): Promise<EventRecord> {
    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
    }

    const updateData: UpdateEventRepoInput = {};

    if (input.code !== undefined) {
      const normalizedCode = normalizeEventCode(input.code);
      if (normalizedCode !== existing.code) {
        const duplicate = await this.eventRepo.findByCode(normalizedCode);
        if (duplicate && duplicate.id !== id) {
          throw new ConflictError(
            'EVENT_CODE_TAKEN',
            `Event code '${normalizedCode}' is already in use`,
          );
        }
      }
      updateData.code = normalizedCode;
    }

    if (input.name !== undefined) {
      updateData.name = input.name.trim();
    }
    if (input.venue !== undefined) {
      updateData.venue = input.venue.trim();
    }
    if (input.category !== undefined) {
      updateData.category = input.category;
    }
    if (input.startsAt !== undefined) {
      updateData.startsAt = input.startsAt;
    }
    if (input.ticketPrice !== undefined) {
      updateData.ticketPrice = input.ticketPrice;
    }

    if (input.totalSeats !== undefined) {
      const bookedSeats = existing.totalSeats - existing.seatsAvailable;
      if (input.totalSeats < bookedSeats) {
        throw new ConflictError(
          'SEATS_BELOW_BOOKED',
          `Total seats cannot be less than already booked seats (${bookedSeats})`,
        );
      }
      updateData.totalSeats = input.totalSeats;
      updateData.seatsAvailable = input.totalSeats - bookedSeats;
    }

    return this.eventRepo.update(id, updateData);
  }

  async delete(id: string): Promise<void> {
    const existing = await this.eventRepo.findById(id);
    if (!existing) {
      throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
    }

    const hasConfirmed = await this.eventRepo.hasConfirmedBookings(id);
    if (hasConfirmed) {
      throw new ConflictError(
        'EVENT_HAS_BOOKINGS',
        'Cannot delete an event that has confirmed bookings',
      );
    }

    await this.eventRepo.delete(id);
  }

  async addSeats(id: string, seats: number): Promise<EventRecord> {
    if (typeof seats !== 'number' || !Number.isInteger(seats) || seats < 1) {
      throw new BadRequestError('INVALID_SEAT_COUNT', 'Seats to add must be a positive integer');
    }

    const updated = await this.eventRepo.addSeats(id, seats);
    if (!updated) {
      throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
    }

    return updated;
  }
}
