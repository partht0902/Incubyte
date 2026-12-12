import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../errors/AppError';
import type {
  BookingRecord,
  BookingWithEvent,
  IBookingRepository,
} from '../repositories/booking.repository';
import type { Clock } from '../utils/clock';

export interface BookTicketsInput {
  userId: string;
  eventId: string;
  tickets: number;
}

export class BookingService {
  constructor(
    private readonly bookingRepo: IBookingRepository,
    private readonly clock: Clock,
  ) {}

  async book(input: BookTicketsInput): Promise<BookingRecord> {
    if (
      typeof input.tickets !== 'number' ||
      !Number.isInteger(input.tickets) ||
      input.tickets < 1
    ) {
      throw new BadRequestError(
        'INVALID_TICKET_COUNT',
        'Ticket count must be a positive integer',
      );
    }

    const result = await this.bookingRepo.bookAtomic({
      userId: input.userId,
      eventId: input.eventId,
      tickets: input.tickets,
      now: this.clock.now(),
    });

    switch (result.outcome) {
      case 'BOOKED':
        return result.booking;
      case 'NOT_FOUND':
        throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found');
      case 'ALREADY_STARTED':
        throw new ConflictError('EVENT_ALREADY_STARTED', 'Cannot book an event that has started');
      case 'INSUFFICIENT_SEATS':
        throw new ConflictError('INSUFFICIENT_SEATS', 'Not enough seats available');
    }
  }

  async listMyBookings(userId: string): Promise<BookingWithEvent[]> {
    return this.bookingRepo.findByUser(userId);
  }

  async cancel(bookingId: string, userId: string): Promise<BookingRecord> {
    const result = await this.bookingRepo.cancelAtomic(bookingId, userId, this.clock.now());

    switch (result.outcome) {
      case 'CANCELLED':
        return result.booking;
      case 'NOT_FOUND':
        throw new NotFoundError('BOOKING_NOT_FOUND', 'Booking not found');
      case 'NOT_OWNER':
        throw new ForbiddenError('NOT_BOOKING_OWNER', 'You do not own this booking');
      case 'ALREADY_STARTED':
        throw new ConflictError(
          'EVENT_ALREADY_STARTED',
          'Cannot cancel a booking after the event has started',
        );
      case 'ALREADY_CANCELLED':
        throw new ConflictError('ALREADY_CANCELLED', 'Booking is already cancelled');
    }
  }
}
