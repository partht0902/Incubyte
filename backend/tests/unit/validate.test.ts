import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { BadRequestError } from '../../src/errors/AppError';
import { validate } from '../../src/middleware/validate';

describe('validate middleware', () => {
  const res = {} as Response;

  it('calls next() with no arguments when body, query, and params are valid', () => {
    const middleware = validate({
      body: z.object({ name: z.string().min(1) }),
      query: z.object({ page: z.coerce.number().int().positive() }),
      params: z.object({ id: z.string().uuid() }),
    });

    const req = {
      body: { name: 'Concert' },
      query: { page: '2' },
      params: { id: '550e8400-e29b-41d4-a716-446655440000' },
    } as unknown as Request;
    const next = jest.fn() as NextFunction;

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
    expect(req.query).toEqual({ page: 2 });
  });

  it('passes BadRequestError with details to next() when body validation fails', () => {
    const middleware = validate({
      body: z.object({
        email: z.string().email(),
        tickets: z.number().int().min(1),
      }),
    });

    const req = {
      body: { email: 'not-an-email', tickets: 0 },
      query: {},
      params: {},
    } as unknown as Request;
    const next = jest.fn<void, [unknown?]>();

    middleware(req, res, next as NextFunction);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0]?.[0] as BadRequestError;
    expect(err).toBeInstanceOf(BadRequestError);
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'body.email' }),
        expect.objectContaining({ path: 'body.tickets' }),
      ]),
    );
  });

  it('passes BadRequestError when query or params validation fails', () => {
    const middleware = validate({
      params: z.object({ id: z.string().uuid() }),
    });

    const req = {
      body: {},
      query: {},
      params: { id: 'bad-id' },
    } as unknown as Request;
    const next = jest.fn<void, [unknown?]>();

    middleware(req, res, next as NextFunction);

    const err = next.mock.calls[0]?.[0] as BadRequestError;
    expect(err).toBeInstanceOf(BadRequestError);
    expect(err.statusCode).toBe(400);
    expect(err.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: 'params.id' })]),
    );
  });
});
