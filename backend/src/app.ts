import express, { type Express } from 'express';
import { AuthController } from './controllers/auth.controller';
import { BookingController } from './controllers/booking.controller';
import { EventController } from './controllers/event.controller';
import { errorHandler } from './middleware/errorHandler';
import { createAuthRouter } from './routes/auth.routes';
import { createBookingRouter } from './routes/booking.routes';
import { createEventRouter } from './routes/event.routes';
import { createHealthRouter } from './routes/health.routes';
import type { AuthService } from './services/auth.service';
import type { BookingService } from './services/booking.service';
import type { EventService } from './services/event.service';

export interface AppDependencies {
  authService?: AuthService;
  eventService?: EventService;
  bookingService?: BookingService;
  jwtSecret?: string;
}

export function createApp(deps: AppDependencies = {}): Express {
  const app = express();
  app.use(express.json());

  app.use('/api', createHealthRouter());

  if (deps.authService) {
    const authController = new AuthController(deps.authService);
    app.use('/api/auth', createAuthRouter(authController));
  }

  if (deps.eventService && deps.jwtSecret) {
    const eventController = new EventController(deps.eventService);
    const bookingController = deps.bookingService
      ? new BookingController(deps.bookingService)
      : undefined;
    app.use('/api/events', createEventRouter(eventController, deps.jwtSecret, bookingController));
  }

  if (deps.bookingService && deps.jwtSecret) {
    const bookingController = new BookingController(deps.bookingService);
    app.use('/api/bookings', createBookingRouter(bookingController, deps.jwtSecret));
  }

  app.use(errorHandler);
  return app;
}
