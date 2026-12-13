import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { EventItem } from '../api/events';
import { EventCard } from '../components/EventCard';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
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

const secondEvent: EventItem = {
  id: 'evt-2',
  code: 'TECH-1',
  name: 'React Summit',
  venue: 'Bengaluru Convention Center',
  category: 'CONFERENCE',
  startsAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
  ticketPrice: 250000,
  totalSeats: 200,
  seatsAvailable: 120,
  createdAt: futureIso,
  updatedAt: futureIso,
};

function renderWithProviders(ui: React.ReactElement, initialEntries = ['/']) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter
            initialEntries={initialEntries}
            future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
          >
            {ui}
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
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
    it('renders You May Like, Shows Near You, and opens Event Detail modal', async () => {
      const user = userEvent.setup();
      vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
        const url = String(input);
        if (url.includes('/api/bookings/me')) {
          return Promise.resolve(
            new Response(JSON.stringify({ bookings: [] }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }),
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              items: [baseEvent, secondEvent],
              total: 2,
              page: 1,
              limit: 12,
              totalPages: 1,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      });

      renderWithProviders(<DashboardPage />);

      expect(await screen.findByText(/what you may like/i)).toBeInTheDocument();
      expect(screen.getByText(/shows near you/i)).toBeInTheDocument();

      const detailButtons = await screen.findAllByRole('button', { name: /view details/i });
      await user.click(detailButtons[0]!);

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText(/event details/i)).toBeInTheDocument();
    });

    it('shows autocomplete suggestions in the search bar when typing', async () => {
      const user = userEvent.setup();
      vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
        const url = String(input);
        if (url.includes('/api/bookings/me')) {
          return Promise.resolve(
            new Response(JSON.stringify({ bookings: [] }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }),
          );
        }
        if (url.includes('/api/events/search')) {
          return Promise.resolve(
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
          );
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              items: [baseEvent, secondEvent],
              total: 2,
              page: 1,
              limit: 12,
              totalPages: 1,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        );
      });

      renderWithProviders(<DashboardPage />);

      const searchInput = await screen.findByLabelText(/search by name/i);
      await user.type(searchInput, 'Rock');

      const listbox = await screen.findByRole('listbox', { name: /search suggestions/i });
      expect(listbox).toBeInTheDocument();
      expect(listbox).toHaveTextContent('Rock Concert');
    });

    it('shows empty state when filtered search returns no events', async () => {
      const user = userEvent.setup();
      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
        const url = String(input);
        if (url.includes('/api/bookings/me')) {
          return Promise.resolve(
            new Response(JSON.stringify({ bookings: [] }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }),
          );
        }
        if (url.includes('/api/events/search')) {
          return Promise.resolve(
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
        }
        return Promise.resolve(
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
        );
      });

      renderWithProviders(<DashboardPage />);

      expect((await screen.findAllByText('Rock Concert')).length).toBeGreaterThan(0);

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
