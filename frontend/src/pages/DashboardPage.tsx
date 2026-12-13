import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Compass,
  Flame,
  LocateFixed,
  MapPin,
  Search,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchMyBookings } from '../api/bookings';
import { fetchEvents, searchEvents, type EventItem } from '../api/events';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { EventDetailModal } from '../components/EventDetailModal';
import { useDebounce } from '../hooks/useDebounce';
import { getEventImage, HERO_BANNER_IMAGE } from '../lib/eventImages';
import { formatCurrency, formatEventDate } from '../lib/formatters';

interface DashboardPageProps {
  onSelectEvent?: (event: EventItem) => void;
}

const POPULAR_CITIES = ['Mumbai', 'Bengaluru', 'Delhi', 'Pune'];

export function DashboardPage({ onSelectEvent }: DashboardPageProps) {
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [detailEvent, setDetailEvent] = useState<EventItem | null>(null);
  const [userCity, setUserCity] = useState<string>('Mumbai');
  const [locationNote, setLocationNote] = useState<string>('Showing events near Mumbai');
  const [qInput, setQInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const debouncedQ = useDebounce(qInput, 200);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['events', 'home'],
    queryFn: () => fetchEvents(1, 24),
  });

  const { data: myBookingsData } = useQuery({
    queryKey: ['bookings', 'me'],
    queryFn: fetchMyBookings,
  });

  const trimmedSearch = debouncedQ.trim();
  const { data: autocompleteData } = useQuery({
    queryKey: ['events', 'autocomplete', trimmedSearch],
    queryFn: () => searchEvents({ q: trimmedSearch, page: 1, limit: 6 }),
    enabled: trimmedSearch.length > 0 && showSuggestions,
  });

  const events = useMemo(() => data?.items ?? [], [data]);
  const hugeUpcomingEvents = useMemo(() => events.slice(0, 4), [events]);

  const recommendedEvents = useMemo(() => {
    const available = events.filter(
      (e) => e.seatsAvailable > 0 && new Date(e.startsAt).getTime() > Date.now(),
    );

    if (trimmedSearch.length > 0) {
      const term = trimmedSearch.toLowerCase();
      const matched = available.filter(
        (e) =>
          e.name.toLowerCase().includes(term) ||
          e.venue.toLowerCase().includes(term) ||
          e.category.toLowerCase().includes(term),
      );
      if (matched.length > 0) return matched.slice(0, 3);
    }

    const preferredCategories = new Set(
      (myBookingsData?.bookings ?? []).map((b) => b.event.category),
    );
    const sorted = [...available].sort((a, b) => {
      const aPref = preferredCategories.has(a.category) ? 0 : 1;
      const bPref = preferredCategories.has(b.category) ? 0 : 1;
      if (aPref !== bPref) return aPref - bPref;
      return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
    });
    return sorted.slice(0, 3);
  }, [events, trimmedSearch, myBookingsData]);

  const nearMeEvents = useMemo(() => {
    if (!userCity) return events.slice(0, 3);
    const filtered = events.filter((e) =>
      e.venue.toLowerCase().includes(userCity.toLowerCase()),
    );
    return filtered.length > 0 ? filtered.slice(0, 3) : events.slice(0, 3);
  }, [events, userCity]);

  const handleDetectLocation = () => {
    if (!('geolocation' in navigator)) {
      setLocationNote('Geolocation unavailable — pick your city below');
      return;
    }
    setLocationNote('Detecting your location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude } = pos.coords;
        const detected = latitude > 25 ? 'Delhi' : latitude < 15 ? 'Bengaluru' : 'Mumbai';
        setUserCity(detected);
        setLocationNote(`Detected location near ${detected}`);
      },
      () => {
        setLocationNote(`Using ${userCity} (location permission declined)`);
      },
      { timeout: 5000 },
    );
  };

  const openBooking = (evt: EventItem) => {
    onSelectEvent?.(evt);
    setSelectedEvent(evt);
  };

  return (
    <div className="space-y-14">
      {/* Full-Bleed Photo Hero + Live Search */}
      <section className="relative overflow-visible rounded-3xl bg-[#11131a] p-7 shadow-2xl sm:p-11">
        <div className="absolute inset-0 overflow-hidden rounded-3xl">
          <img
            src={HERO_BANNER_IMAGE}
            alt="Live stadium concert and crowd atmosphere"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/65 to-black/35" />
        </div>

        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-accent-400 backdrop-blur-md">
            <Compass className="h-3.5 w-3.5" />
            Live Shows &amp; Experiences
          </span>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            Big Nights. <span className="text-accent-400">Unforgettable Venues.</span>
          </h1>
          <p className="mt-3 text-base text-slate-200">
            Explore concerts, live sports, theatre, and conferences happening around you.
          </p>
        </div>

        {/* Live Search Type Bar with Photo Suggestions */}
        <div ref={searchBoxRef} className="relative mt-7 max-w-2xl">
          <label htmlFor="search-q" className="sr-only">
            Search upcoming events
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-3.5 h-5 w-5 text-brand-500" />
            <input
              id="search-q"
              type="search"
              autoComplete="off"
              placeholder="Search Coldplay, Cricket, React, Mumbai..."
              value={qInput}
              onFocus={() => setShowSuggestions(true)}
              onChange={(e) => {
                setQInput(e.target.value);
                setShowSuggestions(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setShowSuggestions(false);
              }}
              className="w-full rounded-2xl border border-white/20 bg-white/95 py-3.5 pl-12 pr-4 text-sm font-medium text-ink shadow-xl placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/25"
            />
          </div>

          {showSuggestions && qInput.trim().length > 0 && autocompleteData && (
            <ul
              role="listbox"
              aria-label="Search suggestions"
              className="absolute z-30 mt-2 max-h-80 w-full overflow-y-auto rounded-2xl border border-surface-border bg-surface py-1.5 shadow-2xl"
            >
              {autocompleteData.items.length === 0 ? (
                <li className="px-4 py-3 text-sm text-ink-muted">No matching upcoming shows</li>
              ) : (
                autocompleteData.items.map((item) => (
                  <li key={item.id} role="option" aria-selected={false}>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSuggestions(false);
                        setDetailEvent(item);
                      }}
                      className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-surface-muted"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={getEventImage(item.category)}
                          alt=""
                          className="h-11 w-14 shrink-0 rounded-lg object-cover"
                        />
                        <div>
                          <p className="text-sm font-bold text-ink">{item.name}</p>
                          <p className="text-xs text-ink-muted">
                            {item.venue} • {formatEventDate(item.startsAt)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="inline-block rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-bold text-brand-600">
                          {item.category}
                        </span>
                        <p className="mt-1 text-xs font-extrabold text-ink">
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

      {isLoading && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2" aria-busy="true">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-80 animate-pulse rounded-3xl border border-surface-border bg-surface-elevated"
            />
          ))}
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700"
        >
          Failed to load events: {(error as Error).message}
        </div>
      )}

      {/* Huge Upcoming Events Scroll Showcase */}
      {!isLoading && !isError && hugeUpcomingEvents.length > 0 && (
        <section aria-label="Upcoming events showcase" className="space-y-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-brand-600">
                <Flame className="h-4 w-4" />
                On Sale Now
              </span>
              <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-ink">
                Upcoming Shows
              </h2>
            </div>
            <Link
              to="/discover"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:underline"
            >
              Discover more shows
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {hugeUpcomingEvents.map((event) => (
              <EventCard
                key={`huge-${event.id}`}
                event={event}
                variant="featured"
                onBook={openBooking}
                onViewDetails={(evt) => setDetailEvent(evt)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Shows Near Me (Location-based) */}
      {!isLoading && !isError && events.length > 0 && (
        <section aria-label="Shows near me" className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-brand-600" />
                <h2 className="text-2xl font-extrabold text-ink">Shows Near Me</h2>
              </div>
              <p className="mt-0.5 text-xs font-medium text-ink-muted">{locationNote}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDetectLocation}
                className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/30 bg-brand-50 px-3.5 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-100"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                Use my location
              </button>
              {POPULAR_CITIES.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => {
                    setUserCity(city);
                    setLocationNote(`Showing events near ${city}`);
                  }}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                    userCity === city
                      ? 'border-ink bg-ink text-white shadow-sm'
                      : 'border-surface-border bg-surface text-ink-muted hover:text-ink'
                  }`}
                >
                  {city}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {nearMeEvents.map((event) => (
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

      {/* What You May Like */}
      {!isLoading && !isError && recommendedEvents.length > 0 && (
        <section aria-label="What you may like" className="space-y-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-accent-500" />
            <h2 className="text-2xl font-extrabold text-ink">
              {trimmedSearch ? `Recommended for "${trimmedSearch}"` : 'What You May Like'}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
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

      {/* Discover More Callout */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#11131a] via-[#1f1b2e] to-[#2e1624] p-8 text-center text-white shadow-xl sm:p-11">
        <h2 className="text-2xl font-extrabold sm:text-3xl">
          Ready to explore the full lineup?
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-slate-300">
          Filter every concert, sports match, conference, and theatre production by city, category,
          or price.
        </p>
        <Link
          to="/discover"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-500 via-orange-500 to-accent-500 px-6 py-3 text-sm font-extrabold uppercase tracking-wider text-white shadow-lg transition hover:brightness-110"
        >
          Discover More
          <ArrowRight className="h-4 w-4" />
        </Link>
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
