import cors from 'cors';
import express, { type Express } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { AuthController } from './controllers/auth.controller';
import { BookingController } from './controllers/booking.controller';
import { EventController } from './controllers/event.controller';
import { NotFoundError } from './errors/AppError';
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
  corsOrigin?: string;
  enableRateLimit?: boolean;
}

export function createApp(deps: AppDependencies = {}): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: deps.corsOrigin ?? 'http://localhost:5173',
      credentials: true,
    }),
  );

  if (process.env.NODE_ENV !== 'test') {
    app.use(pinoHttp());
  }

  app.use(express.json());

  app.use('/api', createHealthRouter());

  if (deps.authService) {
    const authController = new AuthController(deps.authService);
    const shouldRateLimit = deps.enableRateLimit ?? process.env.NODE_ENV !== 'test';
    if (shouldRateLimit) {
      const authLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 30,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
          error: {
            code: 'RATE_LIMITED',
            message: 'Too many authentication attempts, please try again later',
          },
        },
      });
      app.use('/api/auth', authLimiter, createAuthRouter(authController));
    } else {
      app.use('/api/auth', createAuthRouter(authController));
    }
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

  app.use((_req, _res, next) => {
    next(new NotFoundError('NOT_FOUND', 'Route not found'));
  });

  app.use(errorHandler);
  return app;
}
