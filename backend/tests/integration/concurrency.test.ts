import bcrypt from 'bcrypt';
import request from 'supertest';
import { createApp } from '../../src/app';
import { PrismaBookingRepository } from '../../src/repositories/prisma/prismaBooking.repository';
import { PrismaEventRepository } from '../../src/repositories/prisma/prismaEvent.repository';
import { PrismaUserRepository } from '../../src/repositories/prisma/prismaUser.repository';
import { AuthService } from '../../src/services/auth.service';
import { BookingService } from '../../src/services/booking.service';
import { EventService } from '../../src/services/event.service';
import { SystemClock } from '../../src/utils/clock';
import { signJwt } from '../../src/utils/jwt';
import { resetDatabase, testPrisma } from '../helpers/db';

const jwtConfig = {
  secret: 'integration-test-jwt-secret-at-least-32-chars',
  expiresIn: '1h',
};

describe('Concurrency (integration)', () => {
  const clock = new SystemClock();
  const userRepo = new PrismaUserRepository(testPrisma);
  const eventRepo = new PrismaEventRepository(testPrisma);
  const bookingRepo = new PrismaBookingRepository(testPrisma);
  const authService = new AuthService(userRepo, jwtConfig);
  const eventService = new EventService(eventRepo, clock);
  const bookingService = new BookingService(bookingRepo, clock);

  const app = createApp({
    authService,
    eventService,
    bookingService,
    jwtSecret: jwtConfig.secret,
  });

  let userToken: string;
  let eventId: string;

  beforeEach(async () => {
    await resetDatabase();

    const user = await testPrisma.user.create({
      data: {
        name: 'Concurrent User',
        email: 'concurrent@test.com',
        passwordHash: await bcrypt.hash('password123', 4),
        role: 'USER',
      },
    });
    userToken = signJwt({ sub: user.id, role: 'USER' }, jwtConfig.secret, '1h');

    const event = await testPrisma.event.create({
      data: {
        code: 'CONC-1',
        name: 'Limited Show',
        venue: 'Small Club',
        category: 'CONCERT',
        startsAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        ticketPrice: 10000,
        totalSeats: 5,
        seatsAvailable: 5,
      },
    });
    eventId = event.id;
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it('allows exactly 5 out of 10 parallel 1-ticket bookings against 5 seats', async () => {
    const requests = Array.from({ length: 10 }, () =>
      request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 }),
    );

    const responses = await Promise.all(requests);
    const successes = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(successes).toHaveLength(5);
    expect(conflicts).toHaveLength(5);

    const event = await testPrisma.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(event.seatsAvailable).toBe(0);

    const bookingsCount = await testPrisma.booking.count({ where: { eventId } });
    expect(bookingsCount).toBe(5);
  });

  it('restores seats exactly once on parallel double-cancel', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);
    const bookingId = (bookRes.body as { booking: { id: string } }).booking.id;

    const [res1, res2] = await Promise.all([
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`),
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const event = await testPrisma.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(event.seatsAvailable).toBe(5);
  });

  it('keeps 0 <= seatsAvailable <= totalSeats under interleaved parallel book and cancel', async () => {
    const initialBook = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    const bookingId = (initialBook.body as { booking: { id: string } }).booking.id;

    const ops = [
      request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`),
      ...Array.from({ length: 6 }, () =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 1 }),
      ),
    ];

    await Promise.all(ops);

    const event = await testPrisma.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(event.seatsAvailable).toBeGreaterThanOrEqual(0);
    expect(event.seatsAvailable).toBeLessThanOrEqual(event.totalSeats);
  });
});
