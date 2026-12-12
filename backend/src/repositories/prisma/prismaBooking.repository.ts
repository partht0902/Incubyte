import type { PrismaClient } from '@prisma/client';
import type {
  BookAtomicInput,
  BookAtomicResult,
  BookingWithEvent,
  CancelAtomicResult,
  IBookingRepository,
} from '../booking.repository';

export class PrismaBookingRepository implements IBookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async bookAtomic(input: BookAtomicInput): Promise<BookAtomicResult> {
    return this.prisma.$transaction(async (tx) => {
      // Atomic conditional decrement prevents overselling under concurrent requests
      const updatedRows = await tx.$executeRaw`
        UPDATE "Event"
        SET "seatsAvailable" = "seatsAvailable" - ${input.tickets},
            "updatedAt" = ${input.now}
        WHERE "id" = ${input.eventId}
          AND "seatsAvailable" >= ${input.tickets}
          AND "startsAt" > ${input.now}
      `;

      if (updatedRows === 0) {
        const event = await tx.event.findUnique({ where: { id: input.eventId } });
        if (!event) {
          return { outcome: 'NOT_FOUND' };
        }
        if (event.startsAt.getTime() <= input.now.getTime()) {
          return { outcome: 'ALREADY_STARTED' };
        }
        return { outcome: 'INSUFFICIENT_SEATS' };
      }

      const event = await tx.event.findUniqueOrThrow({ where: { id: input.eventId } });
      const booking = await tx.booking.create({
        data: {
          userId: input.userId,
          eventId: input.eventId,
          tickets: input.tickets,
          unitPrice: event.ticketPrice,
          totalPrice: event.ticketPrice * input.tickets,
          bookedAt: input.now,
          status: 'CONFIRMED',
        },
      });

      return { outcome: 'BOOKED', booking };
    });
  }

  async findByUser(userId: string): Promise<BookingWithEvent[]> {
    return this.prisma.booking.findMany({
      where: { userId },
      orderBy: { bookedAt: 'desc' },
      include: {
        event: {
          select: {
            id: true,
            code: true,
            name: true,
            venue: true,
            category: true,
            startsAt: true,
          },
        },
      },
    });
  }

  async cancelAtomic(_bookingId: string, _userId: string, _now: Date): Promise<CancelAtomicResult> {
    // Implemented in Step 8
    return Promise.resolve({ outcome: 'NOT_FOUND' });
  }
}
