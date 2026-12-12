import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z.number().int('Ticket count must be an integer').min(1, 'At least 1 ticket required'),
});

export const bookingIdParamSchema = z.object({
  id: z.string().uuid('Invalid booking id'),
});

export type BookTicketsBody = z.infer<typeof bookTicketsSchema>;
