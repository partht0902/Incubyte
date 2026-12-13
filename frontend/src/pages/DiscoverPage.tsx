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
import { EventDetailModal } from '../components/EventDetailModal';
import { useDebounce } from '../hooks/useDebounce';

export function DiscoverPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [detailEvent, setDetailEvent] = useState<EventItem | null>(null);

  const [qInput, setQInput] = useState(() => searchParams.get('q') ?? '');
  const debouncedQ = useDebounce(qInput, 250);

  const venue = searchParams.get('venue') ?? '';
  const category = (searchParams.get('category') as EventCategory | '') ?? '';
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

  const hasFilters = Boolean(debouncedQ || venue || category || minPrice || maxPrice);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['events', 'discover', { debouncedQ, venue, category, minPrice, maxPrice, page }],
    queryFn: () =>
      hasFilters
        ? searchEvents({
            q: debouncedQ || undefined,
            venue: venue || undefined,
            category: category || undefined,
            minPrice: minPrice || undefined,
            maxPrice: maxPrice || undefined,
            page,
            limit: 12,
          })
        : fetchEvents(page, 12),
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-400">
            Full Catalog
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-ink">Discover &amp; Book Events</h1>
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-surface-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
            Clear filters
          </button>
        )}
      </div>

      <section
        aria-label="Discover filters"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-surface-border bg-surface p-4 shadow-lg sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="sm:col-span-2">
          <label htmlFor="discover-q" className="block text-xs font-medium text-ink-muted">
            Search by name
          </label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-brand-400" />
            <input
              id="discover-q"
              type="search"
              placeholder="Event name..."
              value={qInput}
              onChange={(e) => setQInput(e.target.value)}
              className="w-full rounded-lg border border-surface-border bg-surface-elevated py-2 pl-9 pr-3 text-sm text-ink placeholder:text-slate-500 focus:border-brand-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="discover-category" className="block text-xs font-medium text-ink-muted">
            Category
          </label>
          <select
            id="discover-category"
            value={category}
            onChange={(e) => updateFilter('category', e.target.value)}
            className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none"
          >
            <option value="">All categories</option>
            <option value="CONCERT">Concert</option>
            <option value="CONFERENCE">Conference</option>
            <option value="SPORTS">Sports</option>
            <option value="THEATRE">Theatre</option>
          </select>
        </div>

        <div>
          <label htmlFor="discover-venue" className="block text-xs font-medium text-ink-muted">
            Venue / City
          </label>
          <input
            id="discover-venue"
            type="text"
            placeholder="Mumbai, Bengaluru..."
            value={venue}
            onChange={(e) => updateFilter('venue', e.target.value)}
            className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-3 py-2 text-sm text-ink placeholder:text-slate-500 focus:border-brand-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="discover-min" className="block text-xs font-medium text-ink-muted">
              Min INR
            </label>
            <input
              id="discover-min"
              type="number"
              min={0}
              value={minPrice}
              onChange={(e) => updateFilter('minPrice', e.target.value)}
              className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-2.5 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="discover-max" className="block text-xs font-medium text-ink-muted">
              Max INR
            </label>
            <input
              id="discover-max"
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => updateFilter('maxPrice', e.target.value)}
              className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-2.5 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {isLoading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-56 animate-pulse rounded-2xl border border-surface-border bg-surface"
            />
          ))}
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/40 bg-red-500/10 p-6 text-sm text-red-300"
        >
          Failed to load events: {(error as Error).message}
        </div>
      )}

      {!isLoading && !isError && data && data.items.length === 0 && (
        <div className="rounded-2xl border border-surface-border bg-surface p-10 text-center">
          <p className="text-base font-semibold text-ink">No upcoming events found</p>
          <p className="mt-1 text-sm text-ink-muted">Try adjusting your search or filters.</p>
        </div>
      )}

      {!isLoading && !isError && data && data.items.length > 0 && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onBook={(evt) => setSelectedEvent(evt)}
                onViewDetails={(evt) => setDetailEvent(evt)}
              />
            ))}
          </div>

          {data.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => updateFilter('page', String(page - 1))}
                className="rounded-lg border border-surface-border bg-surface px-3.5 py-1.5 text-sm font-medium text-ink hover:bg-surface-elevated disabled:opacity-50"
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
                className="rounded-lg border border-surface-border bg-surface px-3.5 py-1.5 text-sm font-medium text-ink hover:bg-surface-elevated disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}

      {detailEvent && (
        <EventDetailModal
          event={detailEvent}
          onClose={() => setDetailEvent(null)}
          onBook={(evt) => setSelectedEvent(evt)}
        />
      )}

      {selectedEvent && (
        <BookingModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
      )}
    </div>
  );
}
