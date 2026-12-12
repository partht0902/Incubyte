import { apiFetch } from './client';
import type { EventCategory } from './events';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingRecord {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
}

export interface BookingWithEvent extends BookingRecord {
  event: {
    id: string;
    code: string;
    name: string;
    venue: string;
    category: EventCategory;
    startsAt: string;
  };
}

export function bookEvent(eventId: string, tickets: number): Promise<{ booking: BookingRecord }> {
  return apiFetch(`/api/events/${eventId}/book`, {
    method: 'POST',
    body: { tickets },
  });
}

export function fetchMyBookings(): Promise<{ bookings: BookingWithEvent[] }> {
  return apiFetch('/api/bookings/me');
}

export function cancelBooking(bookingId: string): Promise<{ booking: BookingRecord }> {
  return apiFetch(`/api/bookings/${bookingId}/cancel`, {
    method: 'POST',
  });
}
