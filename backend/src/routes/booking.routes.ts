import { Router } from 'express';
import type { BookingController } from '../controllers/booking.controller';
import { authenticate } from '../middleware/authenticate';
import { validate } from '../middleware/validate';
import { bookingIdParamSchema } from '../schemas/booking.schema';

export function createBookingRouter(controller: BookingController, jwtSecret: string): Router {
  const router = Router();
  const auth = authenticate(jwtSecret);

  router.get('/me', auth, controller.listMine);
  router.post(
    '/:id/cancel',
    auth,
    validate({ params: bookingIdParamSchema }),
    controller.cancel,
  );

  return router;
}
