import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  Compass,
  Flame,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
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

  const { data: discoveryData } = useQuery({
    queryKey: ['events', 'discovery'],
    queryFn: () => fetchEvents(1, 24),
  });

  const { data: myBookingsData } = useQuery({
    queryKey: ['bookings', 'me'],
    queryFn: fetchMyBookings,
  });

  const trimmedSearch = debouncedAutocompleteQ.trim();
  const { data: autocompleteData } = useQuery({
    queryKey: ['events', 'autocomplete', trimmedSearch],
    queryFn: () => searchEvents({ q: trimmedSearch, page: 1, limit: 5 }),
    enabled: trimmedSearch.length > 0 && showSuggestions,
  });

  const discoveryEvents = useMemo(() => discoveryData?.items ?? [], [discoveryData]);
  const featuredEvents = useMemo(() => discoveryEvents.slice(0, 2), [discoveryEvents]);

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
    <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
      {/* Left Event Options & Filters Sidebar */}
      <aside
        aria-label="Event options and filters"
        className="w-full shrink-0 space-y-6 rounded-2xl border border-surface-border bg-surface p-5 shadow-lg lg:sticky lg:top-24 lg:w-72"
      >
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-400">
            Event Options
          </p>
          <div className="mt-3 flex flex-wrap gap-2 lg:flex-col">
            <button
              type="button"
              onClick={() => updateFilter('category', '')}
              className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                category === ''
                  ? 'bg-brand-500 text-slate-950'
                  : 'bg-surface-elevated text-ink-muted hover:text-ink'
              }`}
            >
              <span>All Upcoming</span>
              <span className="text-xs opacity-80">{discoveryData?.total ?? 0}</span>
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => updateFilter('category', cat)}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                  category === cat
                    ? 'bg-brand-500 text-slate-950'
                    : 'bg-surface-elevated text-ink-muted hover:text-ink'
                }`}
              >
                <span>{cat}</span>
              </button>
            ))}
          </div>
        </div>

        <nav aria-label="Dashboard sections" className="hidden border-t border-surface-border pt-5 lg:block">
          <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">Explore</p>
          <ul className="mt-2.5 space-y-1 text-sm">
            <li>
              <a
                href="#featured-shows"
                className="block rounded-lg px-3 py-1.5 text-ink-muted hover:bg-surface-elevated hover:text-brand-400"
              >
                Featured Upcoming
              </a>
            </li>
            <li>
              <a
                href="#what-you-may-like"
                className="block rounded-lg px-3 py-1.5 text-ink-muted hover:bg-surface-elevated hover:text-brand-400"
              >
                What You May Like
              </a>
            </li>
            <li>
              <a
                href="#shows-near-you"
                className="block rounded-lg px-3 py-1.5 text-ink-muted hover:bg-surface-elevated hover:text-brand-400"
              >
                Shows Near You
              </a>
            </li>
            <li>
              <a
                href="#discover-more"
                className="block rounded-lg px-3 py-1.5 text-ink-muted hover:bg-surface-elevated hover:text-brand-400"
              >
                Discover More
              </a>
            </li>
          </ul>
        </nav>

        {/* Detailed Filters */}
        <section aria-label="Event filters" className="space-y-3 border-t border-surface-border pt-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-ink-muted">
              <SlidersHorizontal className="h-3.5 w-3.5 text-brand-400" />
              Refine
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                aria-label="Clear filters"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-400 hover:underline"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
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
              className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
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
              className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-3 py-2 text-sm text-ink placeholder:text-slate-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="filter-from" className="block text-xs font-medium text-ink-muted">
                From
              </label>
              <input
                id="filter-from"
                type="date"
                value={from}
                onChange={(e) => updateFilter('from', e.target.value)}
                className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-2.5 py-1.5 text-xs text-ink focus:border-brand-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="filter-to" className="block text-xs font-medium text-ink-muted">
                To
              </label>
              <input
                id="filter-to"
                type="date"
                value={to}
                onChange={(e) => updateFilter('to', e.target.value)}
                className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-2.5 py-1.5 text-xs text-ink focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="filter-min-price"
                className="block text-xs font-medium text-ink-muted"
              >
                Min INR
              </label>
              <input
                id="filter-min-price"
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => updateFilter('minPrice', e.target.value)}
                className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-2.5 py-1.5 text-xs text-ink focus:border-brand-500 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="filter-max-price"
                className="block text-xs font-medium text-ink-muted"
              >
                Max INR
              </label>
              <input
                id="filter-max-price"
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => updateFilter('maxPrice', e.target.value)}
                className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-2.5 py-1.5 text-xs text-ink focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>
        </section>
      </aside>

      {/* Main Content Area */}
      <div className="min-w-0 flex-1 space-y-12">
        {/* Search Bar + Hero */}
        <section className="relative overflow-visible rounded-2xl border border-surface-border bg-gradient-to-br from-surface-elevated via-surface to-surface-muted p-6 shadow-xl sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-400">
                <Compass className="h-3.5 w-3.5" />
                Live Entertainment
              </span>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                Unforgettable Nights, <span className="text-brand-400">Booked Instantly</span>
              </h1>
              <p className="mt-2 text-sm text-ink-muted">
                Browse massive upcoming shows, discover curated picks, and lock in your seats.
              </p>
            </div>

            <div className="flex gap-3">
              <div className="rounded-xl border border-surface-border bg-surface-muted/80 px-4 py-3 text-center">
                <p className="text-xs text-ink-muted">Shows</p>
                <p className="text-2xl font-extrabold text-brand-400">
                  {discoveryData?.total ?? data?.total ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-surface-border bg-surface-muted/80 px-4 py-3 text-center">
                <p className="text-xs text-ink-muted">Seats</p>
                <p className="text-2xl font-extrabold text-ink">{totalSeatsLeft}</p>
              </div>
            </div>
          </div>

          {/* Live Search Bar with Autocomplete */}
          <div ref={searchBoxRef} className="relative mt-6">
            <label htmlFor="search-q" className="sr-only">
              Search by name
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 text-brand-400" />
              <input
                id="search-q"
                type="search"
                autoComplete="off"
                placeholder="Search concerts, conferences, sports, theatre..."
                value={qInput}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setQInput(e.target.value);
                  setShowSuggestions(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setShowSuggestions(false);
                }}
                className="w-full rounded-xl border border-surface-border bg-surface-muted py-3 pl-12 pr-4 text-sm text-ink placeholder:text-slate-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
              />
            </div>

            {showSuggestions && qInput.trim().length > 0 && autocompleteData && (
              <ul
                role="listbox"
                aria-label="Search suggestions"
                className="absolute z-30 mt-2 max-h-80 w-full overflow-y-auto rounded-xl border border-surface-border bg-surface-elevated py-1 shadow-2xl"
              >
                {autocompleteData.items.length === 0 ? (
                  <li className="px-4 py-3 text-sm text-ink-muted">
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
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-brand-500/10"
                      >
                        <div>
                          <p className="text-sm font-bold text-ink">{item.name}</p>
                          <p className="text-xs text-ink-muted">
                            {item.venue} • {formatEventDate(item.startsAt)}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="inline-block rounded-full bg-brand-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-brand-400">
                            {item.category}
                          </span>
                          <p className="mt-1 text-xs font-bold text-ink">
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
        </section>

        {/* Huge Upcoming Events Showcase */}
        {!hasFilters && featuredEvents.length > 0 && (
          <section id="featured-shows" aria-label="Featured upcoming shows" className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="h-5 w-5 text-brand-400" />
                <h2 className="text-2xl font-extrabold tracking-tight text-ink">
                  Featured Upcoming Shows
                </h2>
              </div>
              <a
                href="#discover-more"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-400 hover:underline"
              >
                Discover more
                <ArrowDown className="h-4 w-4" />
              </a>
            </div>
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              {featuredEvents.map((event) => (
                <EventCard
                  key={`feat-${event.id}`}
                  event={event}
                  variant="featured"
                  onBook={openBooking}
                  onViewDetails={(evt) => setDetailEvent(evt)}
                />
              ))}
            </div>
          </section>
        )}

        {/* What You May Like */}
        {!hasFilters && recommendedEvents.length > 0 && (
          <section id="what-you-may-like" aria-label="What you may like" className="space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-brand-400" />
              <h2 className="text-xl font-extrabold text-ink">What You May Like</h2>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
          <section id="shows-near-you" aria-label="Shows near you" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-brand-400" />
                <h2 className="text-xl font-extrabold text-ink">Shows Near You</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setNearMeVenue('')}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    nearMeVenue === ''
                      ? 'border-brand-500 bg-brand-500/15 text-brand-400'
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
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      nearMeVenue === v
                        ? 'border-brand-500 bg-brand-500/15 text-brand-400'
                        : 'border-surface-border bg-surface text-ink-muted hover:text-ink'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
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

        {/* Discover More / Filtered Catalog */}
        <section id="discover-more" aria-label="Discover more events" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-ink">
              {hasFilters ? 'Matching Events' : 'Discover More Shows'}
            </h2>
            {data && (
              <span className="text-xs font-medium text-ink-muted">
                {data.total} event(s)
              </span>
            )}
          </div>

          {isLoading && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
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
              <p className="mt-1 text-sm text-ink-muted">
                Try adjusting your search or filter criteria.
              </p>
            </div>
          )}

          {!isLoading && !isError && data && data.items.length > 0 && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
        </section>
      </div>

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
