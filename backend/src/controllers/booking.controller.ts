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

  listMine = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const bookings = await this.bookingService.listMyBookings(req.user.id);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  };

  cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const { id } = req.params as { id: string };
      const booking = await this.bookingService.cancel(id, req.user.id);
      res.status(200).json({ booking });
    } catch (err) {
      next(err);
    }
  };
}
