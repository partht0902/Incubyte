import bcrypt from 'bcrypt';
import { ConflictError, UnauthorizedError } from '../errors/AppError';
import type { IUserRepository, PublicUser, UserRecord } from '../repositories/user.repository';
import { signJwt } from '../utils/jwt';

const BCRYPT_ROUNDS = 10;
const INVALID_CREDENTIALS_MSG = 'Invalid email or password';

export interface JwtConfig {
  secret: string;
  expiresIn: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

function toPublicUser(user: UserRecord): PublicUser {
  const { passwordHash: _passwordHash, ...publicUser } = user;
  return publicUser;
}

export class AuthService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly jwtConfig: JwtConfig,
  ) {}

  async register(input: RegisterInput): Promise<{ user: PublicUser }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.userRepo.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError('EMAIL_TAKEN', 'An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const created = await this.userRepo.create({
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'USER',
    });

    return { user: toPublicUser(created) };
  }

  async login(input: LoginInput): Promise<{ token: string; user: PublicUser }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.userRepo.findByEmail(normalizedEmail);

    // Return the exact same error for unknown email and wrong password to prevent enumeration
    if (!user) {
      throw new UnauthorizedError('INVALID_CREDENTIALS', INVALID_CREDENTIALS_MSG);
    }

    const isMatch = await bcrypt.compare(input.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError('INVALID_CREDENTIALS', INVALID_CREDENTIALS_MSG);
    }

    const token = signJwt(
      { sub: user.id, role: user.role },
      this.jwtConfig.secret,
      this.jwtConfig.expiresIn,
    );

    return { token, user: toPublicUser(user) };
  }
}
