import type { NextFunction, Request, Response } from 'express';
import type {
  AddSeatsBody,
  CreateEventBody,
  ListEventsQuery,
  SearchEventsQuery,
  UpdateEventBody,
} from '../schemas/event.schema';
import type { EventService } from '../services/event.service';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const body = req.body as CreateEventBody;
      const event = await this.eventService.create(body);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  };

  listUpcoming = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ListEventsQuery;
      const result = await this.eventService.listUpcoming({
        page: query.page,
        limit: query.limit,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as SearchEventsQuery;
      const result = await this.eventService.search(query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const body = req.body as UpdateEventBody;
      const event = await this.eventService.update(id, body);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      await this.eventService.delete(id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  };

  addSeats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const body = req.body as AddSeatsBody;
      const event = await this.eventService.addSeats(id, body.seats);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };
}
