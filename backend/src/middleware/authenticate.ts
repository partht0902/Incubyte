import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import { verifyJwt } from '../utils/jwt';

export function authenticate(jwtSecret: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      next(new UnauthorizedError('UNAUTHENTICATED', 'Missing or invalid authorization header'));
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      next(new UnauthorizedError('UNAUTHENTICATED', 'Missing authentication token'));
      return;
    }

    try {
      const payload = verifyJwt(token, jwtSecret);
      req.user = { id: payload.sub, role: payload.role };
      next();
    } catch (err) {
      next(err);
    }
  };
}
