export type EventCategory = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE';

export interface EventRecord {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPrice: number;
  totalSeats: number;
  seatsAvailable: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateEventRepoInput {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPrice: number;
  totalSeats: number;
}

export interface UpdateEventRepoInput {
  code?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  startsAt?: Date;
  ticketPrice?: number;
  totalSeats?: number;
  seatsAvailable?: number;
}

export interface PaginatedEvents {
  items: EventRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SearchEventsRepoParams {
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
}

export interface IEventRepository {
  findById(id: string): Promise<EventRecord | null>;
  findByCode(code: string): Promise<EventRecord | null>;
  create(input: CreateEventRepoInput): Promise<EventRecord>;
  listUpcoming(params: { now: Date; page: number; limit: number }): Promise<PaginatedEvents>;
  search(params: SearchEventsRepoParams): Promise<PaginatedEvents>;
  update(id: string, input: UpdateEventRepoInput): Promise<EventRecord>;
  addSeats(id: string, seats: number): Promise<EventRecord | null>;
  hasConfirmedBookings(eventId: string): Promise<boolean>;
  delete(id: string): Promise<void>;
}
