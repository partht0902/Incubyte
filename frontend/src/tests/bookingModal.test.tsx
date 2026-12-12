import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { EventItem } from '../api/events';
import { BookingModal } from '../components/BookingModal';
import { ToastProvider } from '../context/ToastContext';
import { formatCurrency } from '../lib/formatters';

const event: EventItem = {
  id: 'evt-1',
  code: 'JAZZ-1',
  name: 'Jazz Evening',
  venue: 'Blue Note',
  category: 'CONCERT',
  startsAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
  ticketPrice: 50000, // 500.00 INR
  totalSeats: 10,
  seatsAvailable: 3,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

function renderModal(onClose = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <BookingModal event={event} onClose={onClose} />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('BookingModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.setItem('event_booking_token', 'tok');
  });

  it('enforces stepper bounds 1..seatsAvailable and updates live total', async () => {
    const user = userEvent.setup();
    renderModal();

    const decBtn = screen.getByRole('button', { name: /decrease tickets/i });
    const incBtn = screen.getByRole('button', { name: /increase tickets/i });

    expect(decBtn).toBeDisabled();
    expect(incBtn).toBeEnabled();
    expect(screen.getByTestId('live-total')).toHaveTextContent(formatCurrency(50000));

    await user.click(incBtn);
    expect(decBtn).toBeEnabled();
    expect(screen.getByTestId('live-total')).toHaveTextContent(formatCurrency(100000));

    await user.click(incBtn);
    expect(incBtn).toBeDisabled();
    expect(screen.getByTestId('live-total')).toHaveTextContent(formatCurrency(150000));
  });

  it('submits booking and closes modal on success', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          booking: {
            id: 'b1',
            userId: 'u1',
            eventId: 'evt-1',
            tickets: 2,
            unitPrice: 50000,
            totalPrice: 100000,
            bookedAt: new Date().toISOString(),
            status: 'CONFIRMED',
            cancelledAt: null,
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    renderModal(onClose);

    await user.click(screen.getByRole('button', { name: /increase tickets/i }));
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  it('shows inline error alert when booking request fails', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: { code: 'INSUFFICIENT_SEATS', message: 'Not enough seats available' },
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    renderModal();
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Not enough seats available');
  });
});
