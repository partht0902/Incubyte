import { PrismaClient } from '@prisma/client';
import { createApp } from './app';
import { loadEnv } from './config/env';
import { PrismaUserRepository } from './repositories/prisma/prismaUser.repository';
import { AuthService } from './services/auth.service';

const env = loadEnv();
const prisma = new PrismaClient();
const userRepo = new PrismaUserRepository(prisma);
const authService = new AuthService(userRepo, {
  secret: env.JWT_SECRET,
  expiresIn: env.JWT_EXPIRES_IN,
});

const app = createApp({ authService, jwtSecret: env.JWT_SECRET });

app.listen(env.PORT, () => {
  console.log(`Server listening on port ${env.PORT}`);
});
