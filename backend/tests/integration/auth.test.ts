import request from 'supertest';
import { createApp } from '../../src/app';
import { PrismaUserRepository } from '../../src/repositories/prisma/prismaUser.repository';
import { AuthService } from '../../src/services/auth.service';
import { resetDatabase, testPrisma } from '../helpers/db';

const jwtConfig = {
  secret: 'integration-test-jwt-secret-at-least-32-chars',
  expiresIn: '1h',
};

describe('Auth endpoints (integration)', () => {
  const userRepo = new PrismaUserRepository(testPrisma);
  const authService = new AuthService(userRepo, jwtConfig);
  const app = createApp({ authService, jwtSecret: jwtConfig.secret });

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await testPrisma.$disconnect();
  });

  describe('POST /api/auth/register', () => {
    it('registers a USER and returns 201 without passwordHash', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'password123',
      });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        user: {
          id: expect.any(String) as string,
          name: 'Alice',
          email: 'alice@example.com',
          role: 'USER',
          createdAt: expect.any(String) as string,
        },
      });
      expect((res.body as { user: Record<string, unknown> }).user).not.toHaveProperty('passwordHash');
    });

    it('returns 409 when registering a duplicate email', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'password123',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'ALICE@example.com',
        password: 'password456',
      });

      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        error: {
          code: 'EMAIL_TAKEN',
          message: expect.any(String) as string,
        },
      });
    });

    it('returns 400 VALIDATION_ERROR for short password or invalid email', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: '',
        email: 'bad-email',
        password: 'short',
      });

      expect(res.status).toBe(400);
      expect((res.body as { error: { code: string } }).error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'bob@example.com',
        password: 'password123',
      });
    });

    it('returns 200 with JWT token and user on valid credentials', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'password123',
      });

      expect(res.status).toBe(200);
      const body = res.body as { token: string; user: Record<string, unknown> };
      expect(typeof body.token).toBe('string');
      expect(body.user.email).toBe('bob@example.com');
      expect(body.user).not.toHaveProperty('passwordHash');
    });

    it('returns 401 with identical message for wrong password and unknown email', async () => {
      const wrongPass = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'wrong-password',
      });
      const unknownEmail = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'password123',
      });

      expect(wrongPass.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(wrongPass.body).toEqual(unknownEmail.body);
    });
  });
});
