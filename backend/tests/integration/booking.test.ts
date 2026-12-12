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

describe('POST /api/events/:id/book (integration)', () => {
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
        name: 'Buyer',
        email: 'buyer@test.com',
        passwordHash: await bcrypt.hash('password123', 4),
        role: 'USER',
      },
    });
    userToken = signJwt({ sub: user.id, role: 'USER' }, jwtConfig.secret, '1h');

    const event = await testPrisma.event.create({
      data: {
        code: 'BOOK-1',
        name: 'Jazz Night',
        venue: 'Blue Note',
        category: 'CONCERT',
        startsAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        ticketPrice: 25000,
        totalSeats: 10,
        seatsAvailable: 4,
      },
    });
    eventId = event.id;
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it('books tickets atomically, snapshots price, and decrements seatsAvailable', async () => {
    const res = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    const body = res.body as {
      booking: { tickets: number; unitPrice: number; totalPrice: number; status: string };
    };
    expect(body.booking).toMatchObject({
      tickets: 3,
      unitPrice: 25000,
      totalPrice: 75000,
      status: 'CONFIRMED',
    });

    const updatedEvent = await testPrisma.event.findUnique({ where: { id: eventId } });
    expect(updatedEvent?.seatsAvailable).toBe(1);
  });

  it('returns 400 for invalid ticket counts (e.g. string "2" or 0)', async () => {
    const res = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: '2' });

    expect(res.status).toBe(400);
  });

  it('returns 409 INSUFFICIENT_SEATS when requesting more seats than available', async () => {
    const res = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 5 });

    expect(res.status).toBe(409);
    expect((res.body as { error: { code: string } }).error.code).toBe('INSUFFICIENT_SEATS');
  });

  it('lists caller bookings on GET /api/bookings/me and cancels on POST /api/bookings/:id/cancel', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });
    expect(bookRes.status).toBe(201);
    const bookingId = (bookRes.body as { booking: { id: string } }).booking.id;

    const myRes = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(myRes.status).toBe(200);
    expect((myRes.body as { bookings: Array<{ id: string }> }).bookings).toHaveLength(1);

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.status).toBe(200);
    expect((cancelRes.body as { booking: { status: string } }).booking.status).toBe('CANCELLED');

    const doubleCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(doubleCancel.status).toBe(409);

    const updatedEvent = await testPrisma.event.findUnique({ where: { id: eventId } });
    expect(updatedEvent?.seatsAvailable).toBe(4);
  });
});
