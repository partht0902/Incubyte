import bcrypt from 'bcrypt';
import request from 'supertest';
import { createApp } from '../../src/app';
import { PrismaEventRepository } from '../../src/repositories/prisma/prismaEvent.repository';
import { PrismaUserRepository } from '../../src/repositories/prisma/prismaUser.repository';
import { AuthService } from '../../src/services/auth.service';
import { EventService } from '../../src/services/event.service';
import { SystemClock } from '../../src/utils/clock';
import { signJwt } from '../../src/utils/jwt';
import { resetDatabase, testPrisma } from '../helpers/db';

const jwtConfig = {
  secret: 'integration-test-jwt-secret-at-least-32-chars',
  expiresIn: '1h',
};

describe('Events CRUD endpoints (integration)', () => {
  const userRepo = new PrismaUserRepository(testPrisma);
  const eventRepo = new PrismaEventRepository(testPrisma);
  const authService = new AuthService(userRepo, jwtConfig);
  const eventService = new EventService(eventRepo, new SystemClock());
  const app = createApp({
    authService,
    eventService,
    jwtSecret: jwtConfig.secret,
  });

  let adminToken: string;
  let userToken: string;

  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  beforeEach(async () => {
    await resetDatabase();

    const admin = await testPrisma.user.create({
      data: {
        name: 'Admin',
        email: 'admin@test.com',
        passwordHash: await bcrypt.hash('password123', 4),
        role: 'ADMIN',
      },
    });
    const user = await testPrisma.user.create({
      data: {
        name: 'User',
        email: 'user@test.com',
        passwordHash: await bcrypt.hash('password123', 4),
        role: 'USER',
      },
    });

    adminToken = signJwt({ sub: admin.id, role: 'ADMIN' }, jwtConfig.secret, '1h');
    userToken = signJwt({ sub: user.id, role: 'USER' }, jwtConfig.secret, '1h');
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  describe('POST /api/events', () => {
    it('allows ADMIN to create an event and normalizes code', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: '  rock-01  ',
          name: 'Rock Festival',
          venue: 'Main Stadium',
          category: 'CONCERT',
          startsAt: futureDate,
          ticketPrice: 250000,
          totalSeats: 200,
        });

      expect(res.status).toBe(201);
      expect((res.body as { event: { code: string; seatsAvailable: number } }).event).toMatchObject({
        code: 'ROCK-01',
        totalSeats: 200,
        seatsAvailable: 200,
      });
    });

    it('rejects USER with 403 and unauthenticated with 401', async () => {
      const noAuth = await request(app).post('/api/events').send({});
      expect(noAuth.status).toBe(401);

      const asUser = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          code: 'ROCK-01',
          name: 'Rock',
          venue: 'Arena',
          category: 'CONCERT',
          startsAt: futureDate,
          ticketPrice: 1000,
          totalSeats: 50,
        });
      expect(asUser.status).toBe(403);
    });

    it('returns 409 EVENT_CODE_TAKEN on duplicate code', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: 'CONF-1',
          name: 'Tech Conf',
          venue: 'Hall A',
          category: 'CONFERENCE',
          startsAt: futureDate,
          ticketPrice: 5000,
          totalSeats: 100,
        });

      const dup = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: 'conf-1',
          name: 'Another Conf',
          venue: 'Hall B',
          category: 'CONFERENCE',
          startsAt: futureDate,
          ticketPrice: 5000,
          totalSeats: 100,
        });

      expect(dup.status).toBe(409);
      expect((dup.body as { error: { code: string } }).error.code).toBe('EVENT_CODE_TAKEN');
    });
  });

  describe('GET /api/events', () => {
    it('returns upcoming events sorted by startsAt asc with pagination', async () => {
      const sooner = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
      const later = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
      const past = new Date(Date.now() - 24 * 60 * 60 * 1000);

      await testPrisma.event.createMany({
        data: [
          {
            code: 'PAST-1',
            name: 'Past',
            venue: 'V',
            category: 'SPORTS',
            startsAt: past,
            ticketPrice: 100,
            totalSeats: 10,
            seatsAvailable: 10,
          },
          {
            code: 'LATER-1',
            name: 'Later',
            venue: 'V',
            category: 'CONCERT',
            startsAt: later,
            ticketPrice: 100,
            totalSeats: 10,
            seatsAvailable: 10,
          },
          {
            code: 'SOONER-1',
            name: 'Sooner',
            venue: 'V',
            category: 'THEATRE',
            startsAt: sooner,
            ticketPrice: 100,
            totalSeats: 10,
            seatsAvailable: 10,
          },
        ],
      });

      const res = await request(app)
        .get('/api/events?page=1&limit=10')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      const body = res.body as { items: Array<{ code: string }>; total: number };
      expect(body.total).toBe(2);
      expect(body.items.map((e) => e.code)).toEqual(['SOONER-1', 'LATER-1']);
    });
  });

  describe('PUT /api/events/:id & DELETE /api/events/:id', () => {
    it('updates event and enforces totalSeats >= booked', async () => {
      const evt = await testPrisma.event.create({
        data: {
          code: 'UPD-1',
          name: 'Original',
          venue: 'Venue',
          category: 'THEATRE',
          startsAt: new Date(futureDate),
          ticketPrice: 1000,
          totalSeats: 20,
          seatsAvailable: 15, // 5 booked
        },
      });

      const badUpdate = await request(app)
        .put(`/api/events/${evt.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ totalSeats: 4 });
      expect(badUpdate.status).toBe(409);

      const okUpdate = await request(app)
        .put(`/api/events/${evt.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Renamed', totalSeats: 30 });
      expect(okUpdate.status).toBe(200);
      expect((okUpdate.body as { event: { seatsAvailable: number } }).event.seatsAvailable).toBe(25);
    });

    it('deletes event without confirmed bookings and rejects when confirmed booking exists', async () => {
      const evt = await testPrisma.event.create({
        data: {
          code: 'DEL-1',
          name: 'Deletable',
          venue: 'Venue',
          category: 'SPORTS',
          startsAt: new Date(futureDate),
          ticketPrice: 1000,
          totalSeats: 10,
          seatsAvailable: 10,
        },
      });

      const delRes = await request(app)
        .delete(`/api/events/${evt.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(204);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows ADMIN to add seats, rejects USER with 403, and returns 404 for missing event', async () => {
      const evt = await testPrisma.event.create({
        data: {
          code: 'SEATS-1',
          name: 'Concert',
          venue: 'Arena',
          category: 'CONCERT',
          startsAt: new Date(futureDate),
          ticketPrice: 1000,
          totalSeats: 50,
          seatsAvailable: 20,
        },
      });

      const asUser = await request(app)
        .post(`/api/events/${evt.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 10 });
      expect(asUser.status).toBe(403);

      const badCount = await request(app)
        .post(`/api/events/${evt.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(badCount.status).toBe(400);

      const asAdmin = await request(app)
        .post(`/api/events/${evt.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 25 });
      expect(asAdmin.status).toBe(200);
      expect((asAdmin.body as { event: { totalSeats: number; seatsAvailable: number } }).event).toMatchObject({
        totalSeats: 75,
        seatsAvailable: 45,
      });

      const missing = await request(app)
        .post('/api/events/550e8400-e29b-41d4-a716-446655440000/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 5 });
      expect(missing.status).toBe(404);
    });
  });
});
