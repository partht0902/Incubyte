import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { loadEnv } from '../src/config/env';

const BCRYPT_ROUNDS = 10;

async function main(): Promise<void> {
  const env = loadEnv();
  const prisma = new PrismaClient();

  try {
    const email = env.ADMIN_EMAIL.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, BCRYPT_ROUNDS);

    const admin = await prisma.user.upsert({
      where: { email },
      update: {
        name: env.ADMIN_NAME.trim(),
        passwordHash,
        role: 'ADMIN',
      },
      create: {
        name: env.ADMIN_NAME.trim(),
        email,
        passwordHash,
        role: 'ADMIN',
      },
    });

    console.log(`Seeded admin user: ${admin.email} (${admin.id})`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Failed to seed admin user:', err);
  process.exit(1);
});
