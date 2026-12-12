import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  fetchEvents,
  searchEvents,
  type EventCategory,
  type EventItem,
} from '../api/events';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { useDebounce } from '../hooks/useDebounce';

interface DashboardPageProps {
  onSelectEvent?: (event: EventItem) => void;
}

export function DashboardPage({ onSelectEvent }: DashboardPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const [qInput, setQInput] = useState(() => searchParams.get('q') ?? '');
  const debouncedQ = useDebounce(qInput, 300);

  const venue = searchParams.get('venue') ?? '';
  const category = (searchParams.get('category') as EventCategory | '') ?? '';
  const from = searchParams.get('from') ?? '';
  const to = searchParams.get('to') ?? '';
  const minPrice = searchParams.get('minPrice') ?? '';
  const maxPrice = searchParams.get('maxPrice') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  useEffect(() => {
    const currentQ = searchParams.get('q') ?? '';
    if (debouncedQ !== currentQ) {
      const next = new URLSearchParams(searchParams);
      if (debouncedQ) next.set('q', debouncedQ);
      else next.delete('q');
      next.set('page', '1');
      setSearchParams(next, { replace: true });
    }
  }, [debouncedQ, searchParams, setSearchParams]);

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setQInput('');
    setSearchParams({}, { replace: true });
  };

  const hasFilters = Boolean(
    debouncedQ || venue || category || from || to || minPrice || maxPrice,
  );

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['events', { debouncedQ, venue, category, from, to, minPrice, maxPrice, page }],
    queryFn: () =>
      hasFilters
        ? searchEvents({
            q: debouncedQ || undefined,
            venue: venue || undefined,
            category: category || undefined,
            from: from || undefined,
            to: to || undefined,
            minPrice: minPrice || undefined,
            maxPrice: maxPrice || undefined,
            page,
            limit: 12,
          })
        : fetchEvents(page, 12),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Upcoming Events</h1>
          <p className="text-sm text-ink-muted">Browse, filter, and reserve tickets instantly.</p>
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-surface-border bg-surface px-3 py-1.5 text-sm font-medium text-ink-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
            Clear filters
          </button>
        )}
      </div>

      <section
        aria-label="Event filters"
        className="grid grid-cols-1 gap-3 rounded-xl border border-surface-border bg-surface p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="relative sm:col-span-2">
          <label htmlFor="search-q" className="block text-xs font-medium text-ink-muted">
            Search by name
          </label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              id="search-q"
              type="search"
              placeholder="Concert, conference, sports..."
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              className="w-full rounded-lg border border-surface-border py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-category" className="block text-xs font-medium text-ink-muted">
            Category
          </label>
          <select
            id="filter-category"
            value={category}
            onChange={(e) => updateFilter('category', e.target.value)}
            className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="">All categories</option>
            <option value="CONCERT">Concert</option>
            <option value="CONFERENCE">Conference</option>
            <option value="SPORTS">Sports</option>
            <option value="THEATRE">Theatre</option>
          </select>
        </div>

        <div>
          <label htmlFor="filter-venue" className="block text-xs font-medium text-ink-muted">
            Venue
          </label>
          <input
            id="filter-venue"
            type="text"
            placeholder="Any venue"
            value={venue}
            onChange={(e) => updateFilter('venue', e.target.value)}
            className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <div>
          <label htmlFor="filter-from" className="block text-xs font-medium text-ink-muted">
            From date
          </label>
          <input
            id="filter-from"
            type="date"
            value={from}
            onChange={(e) => updateFilter('from', e.target.value)}
            className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <div>
          <label htmlFor="filter-to" className="block text-xs font-medium text-ink-muted">
            To date
          </label>
          <input
            id="filter-to"
            type="date"
            value={to}
            onChange={(e) => updateFilter('to', e.target.value)}
            className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <div>
          <label htmlFor="filter-min-price" className="block text-xs font-medium text-ink-muted">
            Min price (INR)
          </label>
          <input
            id="filter-min-price"
            type="number"
            min={0}
            value={minPrice}
            onChange={(e) => updateFilter('minPrice', e.target.value)}
            className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>

        <div>
          <label htmlFor="filter-max-price" className="block text-xs font-medium text-ink-muted">
            Max price (INR)
          </label>
          <input
            id="filter-max-price"
            type="number"
            min={0}
            value={maxPrice}
            onChange={(e) => updateFilter('maxPrice', e.target.value)}
            className="mt-1 w-full rounded-lg border border-surface-border px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          />
        </div>
      </section>

      {isLoading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-56 animate-pulse rounded-xl border border-surface-border bg-slate-200/70"
            />
          ))}
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700"
        >
          Failed to load events: {(error as Error).message}
        </div>
      )}

      {!isLoading && !isError && data && data.items.length === 0 && (
        <div className="rounded-xl border border-surface-border bg-surface p-10 text-center">
          <p className="text-base font-medium text-ink">No upcoming events found</p>
          <p className="mt-1 text-sm text-ink-muted">Try adjusting your search or filter criteria.</p>
        </div>
      )}

      {!isLoading && !isError && data && data.items.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onBook={(evt) => {
                  onSelectEvent?.(evt);
                  setSelectedEvent(evt);
                }}
              />
            ))}
          </div>

          {selectedEvent && (
            <BookingModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
          )}

          {data.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => updateFilter('page', String(page - 1))}
                className="rounded-lg border border-surface-border bg-surface px-3 py-1.5 text-sm font-medium disabled:opacity-50"
              >
                Previous
              </button>
              <span className="text-sm text-ink-muted">
                Page {data.page} of {data.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= data.totalPages}
                onClick={() => updateFilter('page', String(page + 1))}
                className="rounded-lg border border-surface-border bg-surface px-3 py-1.5 text-sm font-medium disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
