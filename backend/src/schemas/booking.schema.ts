import { z } from 'zod';

export const bookTicketsSchema = z.object({
  tickets: z.number().int('Ticket count must be an integer').min(1, 'At least 1 ticket required'),
});

export type BookTicketsBody = z.infer<typeof bookTicketsSchema>;
