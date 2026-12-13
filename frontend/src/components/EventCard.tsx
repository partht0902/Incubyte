import { Calendar, MapPin, Ticket } from 'lucide-react';
import type { EventItem } from '../api/events';
import { formatCurrency, formatEventDate } from '../lib/formatters';

interface EventCardProps {
  event: EventItem;
  onBook: (event: EventItem) => void;
  onViewDetails?: (event: EventItem) => void;
  variant?: 'default' | 'featured';
}

const CATEGORY_GRADIENTS: Record<EventItem['category'], string> = {
  CONCERT: 'from-amber-500/20 via-orange-500/10 to-transparent',
  CONFERENCE: 'from-sky-500/20 via-indigo-500/10 to-transparent',
  SPORTS: 'from-emerald-500/20 via-teal-500/10 to-transparent',
  THEATRE: 'from-rose-500/20 via-purple-500/10 to-transparent',
};

export function EventCard({
  event,
  onBook,
  onViewDetails,
  variant = 'default',
}: EventCardProps) {
  const isSoldOut = event.seatsAvailable === 0;
  const hasStarted = new Date(event.startsAt).getTime() <= Date.now();
  const isDisabled = isSoldOut || hasStarted;
  const availablePct =
    event.totalSeats > 0 ? Math.round((event.seatsAvailable / event.totalSeats) * 100) : 0;
  const isFeatured = variant === 'featured';

  return (
    <article
      className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-surface-border bg-surface shadow-lg transition duration-200 hover:-translate-y-0.5 hover:border-brand-500/50 ${
        isFeatured ? 'p-6 sm:p-8' : 'p-5'
      }`}
    >
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b ${CATEGORY_GRADIENTS[event.category]}`}
      />

      <div className="relative">
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center rounded-full border border-brand-500/30 bg-brand-500/10 px-2.5 py-0.5 text-xs font-semibold tracking-wide text-brand-400">
            {event.category}
          </span>
          <div className="flex gap-1.5">
            {isSoldOut && (
              <span className="inline-flex items-center rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-400">
                Sold out
              </span>
            )}
            {hasStarted && (
              <span className="inline-flex items-center rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                Started
              </span>
            )}
          </div>
        </div>

        <h2
          className={`mt-3 font-extrabold tracking-tight text-ink ${
            isFeatured ? 'text-2xl sm:text-3xl' : 'text-lg'
          }`}
        >
          {event.name}
        </h2>
        <p className="mt-1 font-mono text-xs text-ink-muted">{event.code}</p>

        <dl className={`mt-4 space-y-2 text-ink-muted ${isFeatured ? 'text-base' : 'text-sm'}`}>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-brand-400" />
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-brand-400" />
            <dd>{formatEventDate(event.startsAt)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 shrink-0 text-brand-400" />
            <dd>
              {event.seatsAvailable} of {event.totalSeats} seats left
            </dd>
          </div>
        </dl>

        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
          <div
            className={`h-full rounded-full transition-all ${
              isSoldOut ? 'bg-red-500' : 'bg-brand-500'
            }`}
            style={{ width: `${availablePct}%` }}
          />
        </div>
      </div>

      <div className="relative mt-6 flex items-center justify-between gap-2 border-t border-surface-border pt-4">
        <span className={`font-extrabold text-ink ${isFeatured ? 'text-xl' : 'text-base'}`}>
          {formatCurrency(event.ticketPrice)}
        </span>
        <div className="flex items-center gap-2">
          {onViewDetails && (
            <button
              type="button"
              onClick={() => onViewDetails(event)}
              className="rounded-lg border border-surface-border bg-surface-elevated px-3 py-2 text-xs font-semibold text-ink transition hover:border-brand-500/40 hover:text-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              View details
            </button>
          )}
          <button
            type="button"
            disabled={isDisabled}
            onClick={() => onBook(event)}
            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-bold text-slate-950 transition hover:bg-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:cursor-not-allowed disabled:bg-surface-elevated disabled:text-ink-muted"
          >
            Book tickets
          </button>
        </div>
      </div>
    </article>
  );
}
