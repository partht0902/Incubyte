import { Router } from 'express';
import type { BookingController } from '../controllers/booking.controller';
import type { EventController } from '../controllers/event.controller';
import { authenticate } from '../middleware/authenticate';
import { requireRole } from '../middleware/requireRole';
import { validate } from '../middleware/validate';
import { bookTicketsSchema } from '../schemas/booking.schema';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../schemas/event.schema';

export function createEventRouter(
  controller: EventController,
  jwtSecret: string,
  bookingController?: BookingController,
): Router {
  const router = Router();
  const auth = authenticate(jwtSecret);
  const adminOnly = requireRole('ADMIN');

  router.get('/', auth, validate({ query: listEventsQuerySchema }), controller.listUpcoming);
  // Register /search before any /:id routes so 'search' is never captured as an id
  router.get('/search', auth, validate({ query: searchEventsQuerySchema }), controller.search);
  router.post('/', auth, adminOnly, validate({ body: createEventSchema }), controller.create);
  router.put(
    '/:id',
    auth,
    adminOnly,
    validate({ params: eventIdParamSchema, body: updateEventSchema }),
    controller.update,
  );
  router.delete(
    '/:id',
    auth,
    adminOnly,
    validate({ params: eventIdParamSchema }),
    controller.delete,
  );
  router.post(
    '/:id/add-seats',
    auth,
    adminOnly,
    validate({ params: eventIdParamSchema, body: addSeatsSchema }),
    controller.addSeats,
  );

  if (bookingController) {
    router.post(
      '/:id/book',
      auth,
      validate({ params: eventIdParamSchema, body: bookTicketsSchema }),
      bookingController.book,
    );
  }

  return router;
}
