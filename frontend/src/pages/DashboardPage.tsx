import { useQuery } from '@tanstack/react-query';
import { Compass, MapPin, Search, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchMyBookings } from '../api/bookings';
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
import { formatCurrency, formatEventDate } from '../lib/formatters';

interface DashboardPageProps {
  onSelectEvent?: (event: EventItem) => void;
}

const CATEGORIES: EventCategory[] = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE'];

export function DashboardPage({ onSelectEvent }: DashboardPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [detailEvent, setDetailEvent] = useState<EventItem | null>(null);
  const [nearMeVenue, setNearMeVenue] = useState<string>('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const [qInput, setQInput] = useState(() => searchParams.get('q') ?? '');
  const debouncedQ = useDebounce(qInput, 300);
  const debouncedAutocompleteQ = useDebounce(qInput, 150);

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

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setQInput('');
    setShowSuggestions(false);
    setSearchParams({}, { replace: true });
  };

  const hasFilters = Boolean(
    debouncedQ || venue || category || from || to || minPrice || maxPrice,
  );

  // Main catalog query (either filtered search or upcoming events)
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

  // Unfiltered upcoming events for discovery sections (What You May Like & Shows Near You)
  const { data: discoveryData } = useQuery({
    queryKey: ['events', 'discovery'],
    queryFn: () => fetchEvents(1, 24),
  });

  // User bookings to personalize "What You May Like"
  const { data: myBookingsData } = useQuery({
    queryKey: ['bookings', 'me'],
    queryFn: fetchMyBookings,
  });

  // Live autocomplete query when typing in the search bar
  const trimmedSearch = debouncedAutocompleteQ.trim();
  const { data: autocompleteData } = useQuery({
    queryKey: ['events', 'autocomplete', trimmedSearch],
    queryFn: () => searchEvents({ q: trimmedSearch, page: 1, limit: 5 }),
    enabled: trimmedSearch.length > 0 && showSuggestions,
  });

  const discoveryEvents = useMemo(() => discoveryData?.items ?? [], [discoveryData]);

  const recommendedEvents = useMemo(() => {
    const preferredCategories = new Set(
      (myBookingsData?.bookings ?? []).map((b) => b.event.category),
    );
    const available = discoveryEvents.filter(
      (e) => e.seatsAvailable > 0 && new Date(e.startsAt).getTime() > Date.now(),
    );
    const sorted = [...available].sort((a, b) => {
      const aPref = preferredCategories.has(a.category) ? 0 : 1;
      const bPref = preferredCategories.has(b.category) ? 0 : 1;
      if (aPref !== bPref) return aPref - bPref;
      return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
    });
    return sorted.slice(0, 3);
  }, [discoveryEvents, myBookingsData]);

  const availableVenues = useMemo(() => {
    const set = new Set<string>();
    for (const evt of discoveryEvents) {
      set.add(evt.venue);
    }
    return Array.from(set).slice(0, 6);
  }, [discoveryEvents]);

  const nearYouEvents = useMemo(() => {
    const list = nearMeVenue
      ? discoveryEvents.filter((e) => e.venue.toLowerCase().includes(nearMeVenue.toLowerCase()))
      : discoveryEvents;
    return list.slice(0, 3);
  }, [discoveryEvents, nearMeVenue]);

  const totalSeatsLeft = useMemo(
    () => discoveryEvents.reduce((sum, evt) => sum + evt.seatsAvailable, 0),
    [discoveryEvents],
  );

  const openBooking = (evt: EventItem) => {
    onSelectEvent?.(evt);
    setSelectedEvent(evt);
  };

  return (
    <div className="space-y-8">
      {/* Hero Dashboard Overview */}
      <section className="rounded-2xl bg-gradient-to-r from-brand-700 via-brand-600 to-indigo-600 p-6 text-white shadow-md sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
              <Compass className="h-3.5 w-3.5" />
              Live Event Discovery
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Discover &amp; Book Upcoming Shows
            </h1>
            <p className="mt-1.5 text-sm text-indigo-100">
              Explore concerts, conferences, sports, and theatre happening around you.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => updateFilter('category', '')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  category === ''
                    ? 'bg-white text-brand-700'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                All
              </button>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => updateFilter('category', cat)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    category === cat
                      ? 'bg-white text-brand-700'
                      : 'bg-white/15 text-white hover:bg-white/25'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="rounded-xl bg-white/10 p-4 backdrop-blur-sm">
              <p className="text-xs text-indigo-100">Upcoming Shows</p>
              <p className="mt-1 text-2xl font-bold">{discoveryData?.total ?? data?.total ?? 0}</p>
            </div>
            <div className="rounded-xl bg-white/10 p-4 backdrop-blur-sm">
              <p className="text-xs text-indigo-100">Seats Available</p>
              <p className="mt-1 text-2xl font-bold">{totalSeatsLeft}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Search & Filters with Live Autocomplete */}
      <section
        aria-label="Event filters"
        className="grid grid-cols-1 gap-3 rounded-xl border border-surface-border bg-surface p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
      >
        <div ref={searchBoxRef} className="relative sm:col-span-2">
          <label htmlFor="search-q" className="block text-xs font-medium text-ink-muted">
            Search by name
          </label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              id="search-q"
              type="search"
              autoComplete="off"
              placeholder="Concert, conference, sports..."
              value={qInput}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                setQInput(e.target.value);
                setShowSuggestions(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setShowSuggestions(false);
              }}
              className="w-full rounded-lg border border-surface-border py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          {showSuggestions && qInput.trim().length > 0 && autocompleteData && (
            <ul
              role="listbox"
              aria-label="Search suggestions"
              className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-surface-border bg-surface py-1 shadow-lg"
            >
              {autocompleteData.items.length === 0 ? (
                <li className="px-4 py-2.5 text-sm text-ink-muted">
                  No matching upcoming shows
                </li>
              ) : (
                autocompleteData.items.map((item) => (
                  <li key={item.id} role="option" aria-selected={false}>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSuggestions(false);
                        setDetailEvent(item);
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-brand-50/70"
                    >
                      <div>
                        <p className="text-sm font-semibold text-ink">{item.name}</p>
                        <p className="text-xs text-ink-muted">
                          {item.venue} • {formatEventDate(item.startsAt)}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                          {item.category}
                        </span>
                        <p className="mt-0.5 text-xs font-semibold text-ink">
                          {formatCurrency(item.ticketPrice)}
                        </p>
                      </div>
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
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

        <div className="flex items-end gap-2">
          <div className="flex-1">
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
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              aria-label="Clear filters"
              className="inline-flex h-[38px] items-center gap-1 rounded-lg border border-surface-border px-3 text-xs font-medium text-ink-muted hover:bg-slate-100 hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      </section>

      {/* What You May Like */}
      {!hasFilters && recommendedEvents.length > 0 && (
        <section aria-label="What you may like" className="space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-brand-600" />
            <h2 className="text-xl font-bold text-ink">What You May Like</h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recommendedEvents.map((event) => (
              <EventCard
                key={`rec-${event.id}`}
                event={event}
                onBook={openBooking}
                onViewDetails={(evt) => setDetailEvent(evt)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Shows Near You */}
      {!hasFilters && discoveryEvents.length > 0 && (
        <section aria-label="Shows near you" className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-brand-600" />
              <h2 className="text-xl font-bold text-ink">Shows Near You</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setNearMeVenue('')}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  nearMeVenue === ''
                    ? 'border-brand-600 bg-brand-50 text-brand-700'
                    : 'border-surface-border bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                All Venues
              </button>
              {availableVenues.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setNearMeVenue(v)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    nearMeVenue === v
                      ? 'border-brand-600 bg-brand-50 text-brand-700'
                      : 'border-surface-border bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {nearYouEvents.map((event) => (
              <EventCard
                key={`near-${event.id}`}
                event={event}
                onBook={openBooking}
                onViewDetails={(evt) => setDetailEvent(evt)}
              />
            ))}
          </div>
        </section>
      )}

      {/* All Upcoming Events */}
      <section aria-label="All upcoming events" className="space-y-4">
        <h2 className="text-xl font-bold text-ink">
          {hasFilters ? 'Matching Events' : 'All Upcoming Events'}
        </h2>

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
            <p className="mt-1 text-sm text-ink-muted">
              Try adjusting your search or filter criteria.
            </p>
          </div>
        )}

        {!isLoading && !isError && data && data.items.length > 0 && (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.items.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  onBook={openBooking}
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
      </section>

      {detailEvent && (
        <EventDetailModal
          event={detailEvent}
          onClose={() => setDetailEvent(null)}
          onBook={(evt) => openBooking(evt)}
        />
      )}

      {selectedEvent && (
        <BookingModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
      )}
    </div>
  );
}
