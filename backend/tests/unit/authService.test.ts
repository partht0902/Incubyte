import { ConflictError, UnauthorizedError } from '../../src/errors/AppError';
import type { CreateUserInput, IUserRepository, UserRecord } from '../../src/repositories/user.repository';
import { AuthService } from '../../src/services/auth.service';
import { verifyJwt } from '../../src/utils/jwt';

class FakeUserRepository implements IUserRepository {
  private users: UserRecord[] = [];
  private seq = 1;

  findByEmail(email: string): Promise<UserRecord | null> {
    return Promise.resolve(this.users.find((u) => u.email === email) ?? null);
  }

  findById(id: string): Promise<UserRecord | null> {
    return Promise.resolve(this.users.find((u) => u.id === id) ?? null);
  }

  create(input: CreateUserInput): Promise<UserRecord> {
    const user: UserRecord = {
      id: `user-${this.seq++}`,
      name: input.name,
      email: input.email,
      passwordHash: input.passwordHash,
      role: input.role,
      createdAt: new Date('2026-12-12T00:00:00.000Z'),
    };
    this.users.push(user);
    return Promise.resolve(user);
  }

  getAll(): UserRecord[] {
    return this.users;
  }
}

describe('AuthService', () => {
  const jwtConfig = {
    secret: 'test-jwt-secret-at-least-32-chars-long',
    expiresIn: '1h',
  };

  let userRepo: FakeUserRepository;
  let authService: AuthService;

  beforeEach(() => {
    userRepo = new FakeUserRepository();
    authService = new AuthService(userRepo, jwtConfig);
  });

  describe('register', () => {
    it('hashes password, assigns USER role, and omits passwordHash from output', async () => {
      const result = await authService.register({
        name: 'Alice',
        email: 'Alice@Example.com',
        password: 'password123',
      });

      expect(result.user.id).toEqual('user-1');
      expect(result.user.name).toBe('Alice');
      expect(result.user.email).toBe('alice@example.com');
      expect(result.user.role).toBe('USER');
      expect(result.user.createdAt).toBeInstanceOf(Date);
      expect(result.user).not.toHaveProperty('passwordHash');

      const stored = userRepo.getAll()[0];
      expect(stored).toBeDefined();
      expect(stored?.passwordHash).not.toBe('password123');
      expect(stored?.passwordHash.startsWith('$2')).toBe(true);
    });

    it('rejects duplicate email with 409 ConflictError', async () => {
      await authService.register({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'password123',
      });

      await expect(
        authService.register({
          name: 'Alice Two',
          email: 'ALICE@example.com',
          password: 'password456',
        }),
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('login', () => {
    beforeEach(async () => {
      await authService.register({
        name: 'Bob',
        email: 'bob@example.com',
        password: 'secretPassword1',
      });
    });

    it('returns JWT token and sanitized user on valid credentials', async () => {
      const result = await authService.login({
        email: 'BOB@example.com',
        password: 'secretPassword1',
      });

      expect(typeof result.token).toBe('string');
      expect(result.user.id).toBe('user-1');
      expect(result.user.name).toBe('Bob');
      expect(result.user.email).toBe('bob@example.com');
      expect(result.user.role).toBe('USER');
      expect(result.user.createdAt).toBeInstanceOf(Date);
      expect(result.user).not.toHaveProperty('passwordHash');

      const payload = verifyJwt(result.token, jwtConfig.secret);
      expect(payload).toEqual({
        sub: result.user.id,
        role: 'USER',
      });
    });

    it('rejects unknown email and wrong password with 401 and identical error message', async () => {
      let unknownEmailErr: unknown;
      let wrongPasswordErr: unknown;

      try {
        await authService.login({ email: 'nobody@example.com', password: 'secretPassword1' });
      } catch (err) {
        unknownEmailErr = err;
      }

      try {
        await authService.login({ email: 'bob@example.com', password: 'wrongPassword' });
      } catch (err) {
        wrongPasswordErr = err;
      }

      expect(unknownEmailErr).toBeInstanceOf(UnauthorizedError);
      expect(wrongPasswordErr).toBeInstanceOf(UnauthorizedError);
      expect((unknownEmailErr as UnauthorizedError).message).toBe(
        (wrongPasswordErr as UnauthorizedError).message,
      );
      expect((unknownEmailErr as UnauthorizedError).code).toBe(
        (wrongPasswordErr as UnauthorizedError).code,
      );
    });
  });
});
