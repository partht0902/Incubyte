import { PrismaClient, type EventCategory } from '@prisma/client';
import bcrypt from 'bcrypt';
import { loadEnv } from '../src/config/env';

const BCRYPT_ROUNDS = 10;

interface SeedEvent {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  daysFromNow: number;
  ticketPrice: number;
  totalSeats: number;
}

const SAMPLE_EVENTS: SeedEvent[] = [
  {
    code: 'COLDPLAY-MUM',
    name: 'Coldplay: Music of the Spheres Live',
    venue: 'DY Patil Stadium, Mumbai',
    category: 'CONCERT',
    daysFromNow: 6,
    ticketPrice: 450000,
    totalSeats: 250,
  },
  {
    code: 'IPL-FINAL-BLR',
    name: 'T20 Premier Championship Final',
    venue: 'M. Chinnaswamy Stadium, Bengaluru',
    category: 'SPORTS',
    daysFromNow: 9,
    ticketPrice: 320000,
    totalSeats: 180,
  },
  {
    code: 'REACT-INDIA-26',
    name: 'React & TypeScript Summit 2026',
    venue: 'Jio World Convention Centre, Mumbai',
    category: 'CONFERENCE',
    daysFromNow: 12,
    ticketPrice: 199900,
    totalSeats: 150,
  },
  {
    code: 'HAMLET-DEL',
    name: 'The Royal Shakespeare: Hamlet',
    venue: 'Kamani Auditorium, Delhi',
    category: 'THEATRE',
    daysFromNow: 14,
    ticketPrice: 149900,
    totalSeats: 90,
  },
  {
    code: 'SUNBURN-PUNE',
    name: 'Sunburn Arena Electronic Night',
    venue: 'Mahalakshmi Lawns, Pune',
    category: 'CONCERT',
    daysFromNow: 18,
    ticketPrice: 249900,
    totalSeats: 300,
  },
  {
    code: 'AI-CONF-BLR',
    name: 'Applied AI & Systems Engineering Conf',
    venue: 'NIMHANS Convention Centre, Bengaluru',
    category: 'CONFERENCE',
    daysFromNow: 21,
    ticketPrice: 299900,
    totalSeats: 120,
  },
  {
    code: 'ISL-DERBY-MUM',
    name: 'Mumbai City FC vs Bengaluru FC',
    venue: 'Mumbai Football Arena, Mumbai',
    category: 'SPORTS',
    daysFromNow: 25,
    ticketPrice: 99900,
    totalSeats: 200,
  },
  {
    code: 'MUGHAL-THEATRE',
    name: 'Mughal-e-Azam: The Broadway Musical',
    venue: 'NCPA Jamshed Bhabha Theatre, Mumbai',
    category: 'THEATRE',
    daysFromNow: 28,
    ticketPrice: 350000,
    totalSeats: 110,
  },
];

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

    for (const evt of SAMPLE_EVENTS) {
      const startsAt = new Date(Date.now() + evt.daysFromNow * 24 * 60 * 60 * 1000);
      await prisma.event.upsert({
        where: { code: evt.code },
        update: {
          name: evt.name,
          venue: evt.venue,
          category: evt.category,
          startsAt,
          ticketPrice: evt.ticketPrice,
        },
        create: {
          code: evt.code,
          name: evt.name,
          venue: evt.venue,
          category: evt.category,
          startsAt,
          ticketPrice: evt.ticketPrice,
          totalSeats: evt.totalSeats,
          seatsAvailable: evt.totalSeats,
        },
      });
    }

    console.log(`Seeded admin user (${admin.email}) and ${SAMPLE_EVENTS.length} sample events.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Failed to seed database:', err);
  process.exit(1);
});
