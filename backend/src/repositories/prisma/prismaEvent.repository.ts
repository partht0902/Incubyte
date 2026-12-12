import type { PrismaClient } from '@prisma/client';
import type {
  CreateEventRepoInput,
  EventRecord,
  IEventRepository,
  PaginatedEvents,
  UpdateEventRepoInput,
} from '../event.repository';

export class PrismaEventRepository implements IEventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<EventRecord | null> {
    return this.prisma.event.findUnique({ where: { id } });
  }

  async findByCode(code: string): Promise<EventRecord | null> {
    return this.prisma.event.findUnique({ where: { code } });
  }

  async create(input: CreateEventRepoInput): Promise<EventRecord> {
    return this.prisma.event.create({
      data: {
        ...input,
        seatsAvailable: input.totalSeats,
      },
    });
  }

  async listUpcoming(params: { now: Date; page: number; limit: number }): Promise<PaginatedEvents> {
    const where = { startsAt: { gt: params.now } };
    const skip = (params.page - 1) * params.limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.event.findMany({
        where,
        orderBy: { startsAt: 'asc' },
        skip,
        take: params.limit,
      }),
      this.prisma.event.count({ where }),
    ]);

    return {
      items,
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    };
  }

  async update(id: string, input: UpdateEventRepoInput): Promise<EventRecord> {
    return this.prisma.event.update({
      where: { id },
      data: input,
    });
  }

  async hasConfirmedBookings(eventId: string): Promise<boolean> {
    const count = await this.prisma.booking.count({
      where: { eventId, status: 'CONFIRMED' },
    });
    return count > 0;
  }

  async delete(id: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.booking.deleteMany({
        where: { eventId: id, status: 'CANCELLED' },
      }),
      this.prisma.event.delete({ where: { id } }),
    ]);
  }
}
