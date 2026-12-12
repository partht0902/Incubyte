import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { EventItem } from '../api/events';
import { EventCard } from '../components/EventCard';
import { AuthProvider } from '../context/AuthContext';
import { DashboardPage } from '../pages/DashboardPage';

const futureIso = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

const baseEvent: EventItem = {
  id: 'evt-1',
  code: 'ROCK-1',
  name: 'Rock Concert',
  venue: 'Mumbai Arena',
  category: 'CONCERT',
  startsAt: futureIso,
  ticketPrice: 150000,
  totalSeats: 100,
  seatsAvailable: 25,
  createdAt: futureIso,
  updatedAt: futureIso,
};

function renderWithProviders(ui: React.ReactElement, initialEntries = ['/']) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('EventCard & DashboardPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.setItem('event_booking_token', 'tok');
    localStorage.setItem(
      'event_booking_user',
      JSON.stringify({
        id: 'u1',
        name: 'User',
        email: 'u@test.com',
        role: 'USER',
        createdAt: futureIso,
      }),
    );
  });

  describe('EventCard', () => {
    it('disables Book button and shows Sold out badge when seatsAvailable === 0', () => {
      render(<EventCard event={{ ...baseEvent, seatsAvailable: 0 }} onBook={vi.fn()} />);

      expect(screen.getByText(/sold out/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /book/i })).toBeDisabled();
    });

    it('disables Book button and shows Started badge when startsAt <= now', () => {
      render(<EventCard event={{ ...baseEvent, startsAt: pastIso }} onBook={vi.fn()} />);

      expect(screen.getByText(/started/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /book/i })).toBeDisabled();
    });

    it('enables Book button and calls onBook when upcoming and seats available', async () => {
      const user = userEvent.setup();
      const onBook = vi.fn();
      render(<EventCard event={baseEvent} onBook={onBook} />);

      const btn = screen.getByRole('button', { name: /book tickets/i });
      expect(btn).toBeEnabled();
      await user.click(btn);
      expect(onBook).toHaveBeenCalledWith(baseEvent);
    });
  });

  describe('DashboardPage', () => {
    it('renders fetched events and shows empty state when search returns none', async () => {
      const user = userEvent.setup();
      const fetchSpy = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              items: [baseEvent],
              total: 1,
              page: 1,
              limit: 12,
              totalPages: 1,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              items: [],
              total: 0,
              page: 1,
              limit: 12,
              totalPages: 1,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );

      renderWithProviders(<DashboardPage />);

      expect(await screen.findByText('Rock Concert')).toBeInTheDocument();

      await user.selectOptions(screen.getByLabelText(/category/i), 'SPORTS');

      await waitFor(() => {
        expect(fetchSpy).toHaveBeenCalledWith(
          expect.stringContaining('/api/events/search?'),
          expect.any(Object),
        );
      });
      expect(await screen.findByText(/no upcoming events found/i)).toBeInTheDocument();
    });
  });
});
