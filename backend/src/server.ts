import { PrismaClient } from '@prisma/client';
import { createApp } from './app';
import { loadEnv } from './config/env';
import { PrismaBookingRepository } from './repositories/prisma/prismaBooking.repository';
import { PrismaEventRepository } from './repositories/prisma/prismaEvent.repository';
import { PrismaUserRepository } from './repositories/prisma/prismaUser.repository';
import { AuthService } from './services/auth.service';
import { BookingService } from './services/booking.service';
import { EventService } from './services/event.service';
import { SystemClock } from './utils/clock';

const env = loadEnv();
const prisma = new PrismaClient();
const clock = new SystemClock();

const userRepo = new PrismaUserRepository(prisma);
const eventRepo = new PrismaEventRepository(prisma);
const bookingRepo = new PrismaBookingRepository(prisma);

const authService = new AuthService(userRepo, {
  secret: env.JWT_SECRET,
  expiresIn: env.JWT_EXPIRES_IN,
});
const eventService = new EventService(eventRepo, clock);
const bookingService = new BookingService(bookingRepo, clock);

const app = createApp({
  authService,
  eventService,
  bookingService,
  jwtSecret: env.JWT_SECRET,
  corsOrigin: env.CORS_ORIGIN,
});

app.listen(env.PORT, () => {
  console.log(`Server listening on port ${env.PORT}`);
});
