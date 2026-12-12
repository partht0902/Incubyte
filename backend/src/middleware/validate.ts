import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { BadRequestError } from '../errors/AppError';

export interface RequestSchemas {
  body?: ZodType<unknown>;
  query?: ZodType<unknown>;
  params?: ZodType<unknown>;
}

interface ValidationDetail {
  path: string;
  message: string;
}

type RequestPart = keyof RequestSchemas;

function parseRequestPart(
  part: RequestPart,
  schema: ZodType<unknown> | undefined,
  req: Request,
  details: ValidationDetail[],
): void {
  if (!schema) {
    return;
  }
  const result = schema.safeParse(req[part]);
  if (!result.success) {
    for (const issue of result.error.issues) {
      details.push({ path: [part, ...issue.path].join('.'), message: issue.message });
    }
    return;
  }
  (req as unknown as Record<RequestPart, unknown>)[part] = result.data;
}

/**
 * Validates request body, query, and params against Zod schemas.
 * Parsed values replace the raw request fields so downstream handlers
 * receive coerced, typed values.
 */
export function validate(schemas: RequestSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const details: ValidationDetail[] = [];

    parseRequestPart('body', schemas.body, req, details);
    parseRequestPart('query', schemas.query, req, details);
    parseRequestPart('params', schemas.params, req, details);

    if (details.length > 0) {
      next(new BadRequestError('VALIDATION_ERROR', 'Validation failed', details));
      return;
    }

    next();
  };
}
