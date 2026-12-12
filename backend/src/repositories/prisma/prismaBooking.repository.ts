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

  async cancelAtomic(bookingId: string, userId: string, now: Date): Promise<CancelAtomicResult> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: { select: { startsAt: true } } },
      });

      if (!existing) {
        return { outcome: 'NOT_FOUND' };
      }
      if (existing.userId !== userId) {
        return { outcome: 'NOT_OWNER' };
      }
      if (existing.event.startsAt.getTime() <= now.getTime()) {
        return { outcome: 'ALREADY_STARTED' };
      }

      // Conditional status transition guarantees seats are restored at most once
      const updated = await tx.booking.updateMany({
        where: { id: bookingId, status: 'CONFIRMED' },
        data: { status: 'CANCELLED', cancelledAt: now },
      });

      if (updated.count === 0) {
        return { outcome: 'ALREADY_CANCELLED' };
      }

      await tx.event.update({
        where: { id: existing.eventId },
        data: { seatsAvailable: { increment: existing.tickets } },
      });

      const cancelledBooking = await tx.booking.findUniqueOrThrow({
        where: { id: bookingId },
      });
      return { outcome: 'CANCELLED', booking: cancelledBooking };
    });
  }
}
