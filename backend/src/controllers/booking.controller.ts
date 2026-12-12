import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import type { BookTicketsBody } from '../schemas/booking.schema';
import type { BookingService } from '../services/booking.service';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const { id: eventId } = req.params as { id: string };
      const body = req.body as BookTicketsBody;
      const booking = await this.bookingService.book({
        userId: req.user.id,
        eventId,
        tickets: body.tickets,
      });
      res.status(201).json({ booking });
    } catch (err) {
      next(err);
    }
  };
}
