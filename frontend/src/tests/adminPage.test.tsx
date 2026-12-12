import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { EventItem } from '../api/events';
import { ToastProvider } from '../context/ToastContext';
import { AdminPage } from '../pages/AdminPage';

const futureIso = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();

const adminEvent: EventItem = {
  id: 'evt-1',
  code: 'ROCK-1',
  name: 'Rock Concert',
  venue: 'Main Arena',
  category: 'CONCERT',
  startsAt: futureIso,
  ticketPrice: 100000,
  totalSeats: 100,
  seatsAvailable: 80,
  createdAt: futureIso,
  updatedAt: futureIso,
};

function renderAdminPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>
          <AdminPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('AdminPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.setItem('event_booking_token', 'admin-tok');
  });

  it('displays inline server error on duplicate event code during create', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ items: [adminEvent], total: 1, page: 1, limit: 50, totalPages: 1 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: 'EVENT_CODE_TAKEN',
              message: "Event code 'ROCK-1' is already in use",
            },
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    renderAdminPage();

    expect(await screen.findByText('Rock Concert')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /create event/i }));
    await user.type(screen.getByLabelText(/event code/i), 'ROCK-1');
    await user.type(screen.getByLabelText(/event name/i), 'Dup Rock');
    await user.type(screen.getByLabelText(/venue/i), 'Arena');
    await user.type(screen.getByLabelText(/date & time/i), '2027-01-15T18:00');
    await user.clear(screen.getByLabelText(/ticket price/i));
    await user.type(screen.getByLabelText(/ticket price/i), '500');
    await user.clear(screen.getByLabelText(/total seats/i));
    await user.type(screen.getByLabelText(/total seats/i), '50');
    await user.click(screen.getByRole('button', { name: /save event/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Event code 'ROCK-1' is already in use",
    );
  });

  it('deletes event after confirm dialog', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ items: [adminEvent], total: 1, page: 1, limit: 50, totalPages: 1 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [], total: 0, page: 1, limit: 50, totalPages: 1 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    renderAdminPage();

    expect(await screen.findByText('Rock Concert')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /delete/i }));
    await user.click(screen.getByRole('button', { name: /yes, delete/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/events/evt-1',
        expect.objectContaining({ method: 'DELETE' }),
      );
    });
  });
});
