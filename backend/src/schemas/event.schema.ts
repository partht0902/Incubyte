import { z } from 'zod';

const eventCategories = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE'] as const;

export const createEventSchema = z.object({
  code: z.string().trim().min(1, 'Code is required').max(50),
  name: z.string().trim().min(1, 'Name is required').max(200),
  venue: z.string().trim().min(1, 'Venue is required').max(200),
  category: z.enum(eventCategories),
  startsAt: z.coerce.date(),
  ticketPrice: z.number().int('Ticket price must be an integer').min(0),
  totalSeats: z.number().int('Total seats must be an integer').min(1),
});

export const updateEventSchema = z
  .object({
    code: z.string().trim().min(1).max(50).optional(),
    name: z.string().trim().min(1).max(200).optional(),
    venue: z.string().trim().min(1).max(200).optional(),
    category: z.enum(eventCategories).optional(),
    startsAt: z.coerce.date().optional(),
    ticketPrice: z.number().int().min(0).optional(),
    totalSeats: z.number().int().min(1).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event id'),
});

export const listEventsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

export const searchEventsQuerySchema = z.object({
  q: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.enum(eventCategories).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
});

export const addSeatsSchema = z.object({
  seats: z.number().int('Seat count must be an integer').min(1, 'Must add at least 1 seat'),
});

export type CreateEventBody = z.infer<typeof createEventSchema>;
export type UpdateEventBody = z.infer<typeof updateEventSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
export type AddSeatsBody = z.infer<typeof addSeatsSchema>;
