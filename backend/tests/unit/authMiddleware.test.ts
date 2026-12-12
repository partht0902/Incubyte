import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../../src/errors/AppError';
import { authenticate } from '../../src/middleware/authenticate';
import { requireRole } from '../../src/middleware/requireRole';
import { signJwt } from '../../src/utils/jwt';

describe('authenticate & requireRole middleware', () => {
  const jwtSecret = 'test-jwt-secret-at-least-32-chars-long';
  const res = {} as Response;

  describe('authenticate', () => {
    const middleware = authenticate(jwtSecret);

    it('rejects missing Authorization header with 401 UnauthorizedError', () => {
      const req = { headers: {} } as Request;
      const next = jest.fn<void, [unknown?]>();

      middleware(req, res, next as NextFunction);

      const err = next.mock.calls[0]?.[0];
      expect(err).toBeInstanceOf(UnauthorizedError);
      expect((err as UnauthorizedError).code).toBe('UNAUTHENTICATED');
    });

    it('rejects non-Bearer Authorization header with 401 UnauthorizedError', () => {
      const req = { headers: { authorization: 'Basic abc123' } } as Request;
      const next = jest.fn<void, [unknown?]>();

      middleware(req, res, next as NextFunction);

      expect(next.mock.calls[0]?.[0]).toBeInstanceOf(UnauthorizedError);
    });

    it('rejects invalid or expired token with 401 UnauthorizedError', () => {
      const req = { headers: { authorization: 'Bearer invalid.jwt.token' } } as Request;
      const next = jest.fn<void, [unknown?]>();

      middleware(req, res, next as NextFunction);

      expect(next.mock.calls[0]?.[0]).toBeInstanceOf(UnauthorizedError);
    });

    it('attaches req.user and calls next() on valid Bearer token', () => {
      const token = signJwt({ sub: 'user-42', role: 'ADMIN' }, jwtSecret, '1h');
      const req = { headers: { authorization: `Bearer ${token}` } } as Request;
      const next = jest.fn<void, [unknown?]>();

      middleware(req, res, next as NextFunction);

      expect(next).toHaveBeenCalledWith();
      expect(req.user).toEqual({ id: 'user-42', role: 'ADMIN' });
    });
  });

  describe('requireRole', () => {
    const adminOnly = requireRole('ADMIN');

    it('rejects unauthenticated request with 401 UnauthorizedError', () => {
      const req = {} as Request;
      const next = jest.fn<void, [unknown?]>();

      adminOnly(req, res, next as NextFunction);

      expect(next.mock.calls[0]?.[0]).toBeInstanceOf(UnauthorizedError);
    });

    it('rejects USER role on ADMIN route with 403 ForbiddenError', () => {
      const req = { user: { id: 'user-1', role: 'USER' } } as Request;
      const next = jest.fn<void, [unknown?]>();

      adminOnly(req, res, next as NextFunction);

      const err = next.mock.calls[0]?.[0];
      expect(err).toBeInstanceOf(ForbiddenError);
      expect((err as ForbiddenError).code).toBe('FORBIDDEN');
    });

    it('allows ADMIN role through', () => {
      const req = { user: { id: 'admin-1', role: 'ADMIN' } } as Request;
      const next = jest.fn<void, [unknown?]>();

      adminOnly(req, res, next as NextFunction);

      expect(next).toHaveBeenCalledWith();
    });
  });
});
