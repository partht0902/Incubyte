import type { EventCategory } from './event.repository';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  bookedAt: Date;
  status: BookingStatus;
  cancelledAt: Date | null;
}

export interface BookingEventSummary {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
}

export interface BookingWithEvent extends BookingRecord {
  event: BookingEventSummary;
}

export interface BookAtomicInput {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

export type BookAtomicResult =
  | { outcome: 'BOOKED'; booking: BookingRecord }
  | { outcome: 'NOT_FOUND' }
  | { outcome: 'ALREADY_STARTED' }
  | { outcome: 'INSUFFICIENT_SEATS' };

export type CancelAtomicResult =
  | { outcome: 'CANCELLED'; booking: BookingRecord }
  | { outcome: 'NOT_FOUND' }
  | { outcome: 'NOT_OWNER' }
  | { outcome: 'ALREADY_STARTED' }
  | { outcome: 'ALREADY_CANCELLED' };

export interface IBookingRepository {
  bookAtomic(input: BookAtomicInput): Promise<BookAtomicResult>;
  findByUser(userId: string): Promise<BookingWithEvent[]>;
  cancelAtomic(bookingId: string, userId: string, now: Date): Promise<CancelAtomicResult>;
}
