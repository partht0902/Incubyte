import type { NextFunction, Request, Response } from 'express';
import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../src/errors/AppError';
import { errorHandler } from '../../src/middleware/errorHandler';

function createMockResponse(): {
  res: Response;
  statusMock: jest.Mock;
  jsonMock: jest.Mock;
} {
  const jsonMock = jest.fn();
  const statusMock = jest.fn().mockReturnValue({ json: jsonMock });
  const res = { status: statusMock } as unknown as Response;
  return { res, statusMock, jsonMock };
}

describe('errorHandler', () => {
  const req = {} as Request;
  const next = jest.fn() as NextFunction;

  it.each([
    {
      name: 'BadRequestError',
      err: new BadRequestError('VALIDATION_ERROR', 'Invalid input', [{ field: 'email', message: 'Invalid' }]),
      expectedStatus: 400,
      expectedBody: {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid input',
          details: [{ field: 'email', message: 'Invalid' }],
        },
      },
    },
    {
      name: 'UnauthorizedError',
      err: new UnauthorizedError('UNAUTHENTICATED', 'Authentication required'),
      expectedStatus: 401,
      expectedBody: {
        error: {
          code: 'UNAUTHENTICATED',
          message: 'Authentication required',
        },
      },
    },
    {
      name: 'ForbiddenError',
      err: new ForbiddenError('FORBIDDEN', 'Insufficient permissions'),
      expectedStatus: 403,
      expectedBody: {
        error: {
          code: 'FORBIDDEN',
          message: 'Insufficient permissions',
        },
      },
    },
    {
      name: 'NotFoundError',
      err: new NotFoundError('EVENT_NOT_FOUND', 'Event not found'),
      expectedStatus: 404,
      expectedBody: {
        error: {
          code: 'EVENT_NOT_FOUND',
          message: 'Event not found',
        },
      },
    },
    {
      name: 'ConflictError',
      err: new ConflictError('EVENT_CODE_TAKEN', 'Event code already exists'),
      expectedStatus: 409,
      expectedBody: {
        error: {
          code: 'EVENT_CODE_TAKEN',
          message: 'Event code already exists',
        },
      },
    },
  ])('maps $name to HTTP $expectedStatus with consistent error body', ({ err, expectedStatus, expectedBody }) => {
    const { res, statusMock, jsonMock } = createMockResponse();

    expect(err).toBeInstanceOf(AppError);
    errorHandler(err, req, res, next);

    expect(statusMock).toHaveBeenCalledWith(expectedStatus);
    expect(jsonMock).toHaveBeenCalledWith(expectedBody);
  });

  it('maps unexpected errors to 500 INTERNAL_ERROR without leaking details', () => {
    const { res, statusMock, jsonMock } = createMockResponse();
    const err = new Error('Database connection string leaked');

    errorHandler(err, req, res, next);

    expect(statusMock).toHaveBeenCalledWith(500);
    expect(jsonMock).toHaveBeenCalledWith({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
      },
    });
  });
});
