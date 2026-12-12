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

describe('GET /api/events/search (integration)', () => {
  const userRepo = new PrismaUserRepository(testPrisma);
  const eventRepo = new PrismaEventRepository(testPrisma);
  const authService = new AuthService(userRepo, jwtConfig);
  const eventService = new EventService(eventRepo, new SystemClock());
  const app = createApp({
    authService,
    eventService,
    jwtSecret: jwtConfig.secret,
  });

  let userToken: string;

  beforeEach(async () => {
    await resetDatabase();
    const user = await testPrisma.user.create({
      data: {
        name: 'Searcher',
        email: 'searcher@test.com',
        passwordHash: await bcrypt.hash('password123', 4),
        role: 'USER',
      },
    });
    userToken = signJwt({ sub: user.id, role: 'USER' }, jwtConfig.secret, '1h');
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  it('handles /api/events/search without being swallowed by /:id and filters events', async () => {
    const day1 = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const day2 = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);

    await testPrisma.event.createMany({
      data: [
        {
          code: 'SRCH-1',
          name: 'Symphony Orchestra',
          venue: 'Grand Hall',
          category: 'THEATRE',
          startsAt: day1,
          ticketPrice: 3000,
          totalSeats: 100,
          seatsAvailable: 100,
        },
        {
          code: 'SRCH-2',
          name: 'Derby Match',
          venue: 'City Stadium',
          category: 'SPORTS',
          startsAt: day2,
          ticketPrice: 8000,
          totalSeats: 500,
          seatsAvailable: 500,
        },
      ],
    });

    const res = await request(app)
      .get('/api/events/search?q=symphony&category=THEATRE&maxPrice=5000')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    const body = res.body as { items: Array<{ code: string }>; total: number };
    expect(body.total).toBe(1);
    expect(body.items[0]?.code).toBe('SRCH-1');
  });

  it('returns 400 on invalid query parameters', async () => {
    const res = await request(app)
      .get('/api/events/search?minPrice=-50')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(400);
  });
});
