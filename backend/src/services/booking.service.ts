import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError';
import type { BookingRecord, IBookingRepository } from '../repositories/booking.repository';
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
}
