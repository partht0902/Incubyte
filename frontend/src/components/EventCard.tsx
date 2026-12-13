import { Calendar, MapPin, Ticket } from 'lucide-react';
import type { EventItem } from '../api/events';
import { formatCurrency, formatEventDate } from '../lib/formatters';

interface EventCardProps {
  event: EventItem;
  onBook: (event: EventItem) => void;
  onViewDetails?: (event: EventItem) => void;
}

export function EventCard({ event, onBook, onViewDetails }: EventCardProps) {
  const isSoldOut = event.seatsAvailable === 0;
  const hasStarted = new Date(event.startsAt).getTime() <= Date.now();
  const isDisabled = isSoldOut || hasStarted;
  const availablePct =
    event.totalSeats > 0 ? Math.round((event.seatsAvailable / event.totalSeats) * 100) : 0;

  return (
    <article className="flex flex-col justify-between rounded-xl border border-surface-border bg-surface p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
            {event.category}
          </span>
          <div className="flex gap-1.5">
            {isSoldOut && (
              <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                Sold out
              </span>
            )}
            {hasStarted && (
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                Started
              </span>
            )}
          </div>
        </div>

        <h2 className="mt-3 text-lg font-bold text-ink">{event.name}</h2>
        <p className="mt-0.5 font-mono text-xs text-ink-muted">{event.code}</p>

        <dl className="mt-4 space-y-2 text-sm text-ink-muted">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>{formatEventDate(event.startsAt)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>
              {event.seatsAvailable} of {event.totalSeats} seats left
            </dd>
          </div>
        </dl>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full ${isSoldOut ? 'bg-red-400' : 'bg-brand-500'}`}
            style={{ width: `${availablePct}%` }}
          />
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-surface-border pt-4">
        <span className="text-base font-bold text-ink">{formatCurrency(event.ticketPrice)}</span>
        <div className="flex items-center gap-2">
          {onViewDetails && (
            <button
              type="button"
              onClick={() => onViewDetails(event)}
              className="rounded-lg border border-surface-border px-3 py-2 text-xs font-semibold text-ink hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              View details
            </button>
          )}
          <button
            type="button"
            disabled={isDisabled}
            onClick={() => onBook(event)}
            className="rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            Book tickets
          </button>
        </div>
      </div>
    </article>
  );
}
