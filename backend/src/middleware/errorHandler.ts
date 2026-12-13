import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';

interface ErrorResponseBody {
  error: {
    code: string;
    message: string;
    details?: unknown[];
  };
}

/**
 * Centralized Express error handler mapping AppError subclasses to consistent
 * JSON responses while hiding internal details of unexpected errors.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    const body: ErrorResponseBody = {
      error: {
        code: err.code,
        message: err.message,
      },
    };
    if (err.details !== undefined) {
      body.error.details = err.details;
    }
    res.status(err.statusCode).json(body);
    return;
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err);
  }

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    },
  });
}
