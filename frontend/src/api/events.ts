import { apiFetch } from './client';

export type EventCategory = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE';

export interface EventItem {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  totalSeats: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedEvents {
  items: EventItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface EventSearchParams {
  q?: string;
  venue?: string;
  category?: EventCategory | '';
  from?: string;
  to?: string;
  minPrice?: string;
  maxPrice?: string;
  page?: number;
  limit?: number;
}

export function fetchEvents(page = 1, limit = 12): Promise<PaginatedEvents> {
  return apiFetch(`/api/events?page=${page}&limit=${limit}`);
}

export function searchEvents(params: EventSearchParams): Promise<PaginatedEvents> {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.venue) qs.set('venue', params.venue);
  if (params.category) qs.set('category', params.category);
  if (params.from) qs.set('from', new Date(params.from).toISOString());
  if (params.to) qs.set('to', new Date(params.to).toISOString());
  if (params.minPrice) qs.set('minPrice', String(Math.round(Number(params.minPrice) * 100)));
  if (params.maxPrice) qs.set('maxPrice', String(Math.round(Number(params.maxPrice) * 100)));
  qs.set('page', String(params.page ?? 1));
  qs.set('limit', String(params.limit ?? 12));
  return apiFetch(`/api/events/search?${qs.toString()}`);
}

export interface UpsertEventPayload {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  totalSeats: number;
}

export function createEvent(payload: UpsertEventPayload): Promise<{ event: EventItem }> {
  return apiFetch('/api/events', { method: 'POST', body: payload });
}

export function updateEvent(
  id: string,
  payload: Partial<UpsertEventPayload>,
): Promise<{ event: EventItem }> {
  return apiFetch(`/api/events/${id}`, { method: 'PUT', body: payload });
}

export function deleteEvent(id: string): Promise<void> {
  return apiFetch(`/api/events/${id}`, { method: 'DELETE' });
}

export function addSeatsToEvent(id: string, seats: number): Promise<{ event: EventItem }> {
  return apiFetch(`/api/events/${id}/add-seats`, { method: 'POST', body: { seats } });
}
