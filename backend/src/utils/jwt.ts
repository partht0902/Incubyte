import jwt, { type SignOptions } from 'jsonwebtoken';
import { UnauthorizedError } from '../errors/AppError';
import type { UserRole } from '../repositories/user.repository';

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
}

export function signJwt(payload: AuthTokenPayload, secret: string, expiresIn: string): string {
  const options: SignOptions = { expiresIn: expiresIn as SignOptions['expiresIn'] };
  return jwt.sign(payload, secret, options);
}

export function verifyJwt(token: string, secret: string): AuthTokenPayload {
  try {
    const decoded = jwt.verify(token, secret);
    if (typeof decoded === 'object' && decoded !== null) {
      const payload = decoded as { sub?: unknown; role?: unknown };
      if (
        typeof payload.sub === 'string' &&
        (payload.role === 'USER' || payload.role === 'ADMIN')
      ) {
        return { sub: payload.sub, role: payload.role };
      }
    }
    throw new UnauthorizedError('UNAUTHENTICATED', 'Invalid authentication token');
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      throw err;
    }
    throw new UnauthorizedError('UNAUTHENTICATED', 'Invalid or expired authentication token');
  }
}
