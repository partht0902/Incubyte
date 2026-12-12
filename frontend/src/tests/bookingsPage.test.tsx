import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { BookingWithEvent } from '../api/bookings';
import { ToastProvider } from '../context/ToastContext';
import { BookingsPage } from '../pages/BookingsPage';

const futureIso = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

const bookingsFixture: BookingWithEvent[] = [
  {
    id: 'b-upcoming',
    userId: 'u1',
    eventId: 'e1',
    tickets: 2,
    unitPrice: 50000,
    totalPrice: 100000,
    bookedAt: new Date().toISOString(),
    status: 'CONFIRMED',
    cancelledAt: null,
    event: {
      id: 'e1',
      code: 'ROCK-1',
      name: 'Upcoming Rock',
      venue: 'Arena',
      category: 'CONCERT',
      startsAt: futureIso,
    },
  },
  {
    id: 'b-started',
    userId: 'u1',
    eventId: 'e2',
    tickets: 1,
    unitPrice: 20000,
    totalPrice: 20000,
    bookedAt: pastIso,
    status: 'CONFIRMED',
    cancelledAt: null,
    event: {
      id: 'e2',
      code: 'PAST-1',
      name: 'Started Show',
      venue: 'Club',
      category: 'THEATRE',
      startsAt: pastIso,
    },
  },
  {
    id: 'b-cancelled',
    userId: 'u1',
    eventId: 'e3',
    tickets: 1,
    unitPrice: 30000,
    totalPrice: 30000,
    bookedAt: new Date().toISOString(),
    status: 'CANCELLED',
    cancelledAt: new Date().toISOString(),
    event: {
      id: 'e3',
      code: 'CANC-1',
      name: 'Cancelled Show',
      venue: 'Hall',
      category: 'CONFERENCE',
      startsAt: futureIso,
    },
  },
];

function renderBookingsPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>
          <BookingsPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('BookingsPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.setItem('event_booking_token', 'tok');
  });

  it('shows Cancel button only for CONFIRMED bookings whose event has not started', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ bookings: bookingsFixture }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    renderBookingsPage();

    expect(await screen.findByText('Upcoming Rock')).toBeInTheDocument();
    expect(screen.getByText('Started Show')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Show')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);
  });

  it('opens confirm dialog and calls cancel API on confirmation', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ bookings: [bookingsFixture[0]] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            booking: { ...bookingsFixture[0], status: 'CANCELLED' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            bookings: [{ ...bookingsFixture[0], status: 'CANCELLED' }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    renderBookingsPage();

    await user.click(await screen.findByRole('button', { name: /cancel booking/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /yes, cancel booking/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/bookings/b-upcoming/cancel',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
