import { Calendar, MapPin } from 'lucide-react';
import type { EventItem } from '../api/events';
import { getEventImage } from '../lib/eventImages';
import { formatCurrency, formatEventDate } from '../lib/formatters';

interface EventCardProps {
  event: EventItem;
  onBook: (event: EventItem) => void;
  onViewDetails?: (event: EventItem) => void;
  variant?: 'default' | 'featured';
}

const CATEGORY_PILL: Record<EventItem['category'], string> = {
  CONCERT: 'bg-rose-600 text-white',
  SPORTS: 'bg-emerald-600 text-white',
  CONFERENCE: 'bg-indigo-600 text-white',
  THEATRE: 'bg-amber-500 text-slate-950',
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
  const isFeatured = variant === 'featured';
  const photoUrl = getEventImage(event.category);

  if (isFeatured) {
    return (
      <article className="group relative flex min-h-[340px] flex-col justify-end overflow-hidden rounded-3xl bg-[#11131a] shadow-xl transition duration-300 hover:-translate-y-1 hover:shadow-2xl">
        <img
          src={photoUrl}
          alt={event.name}
          className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15" />

        <div className="relative flex flex-1 flex-col justify-between p-6 sm:p-7">
          <div className="flex items-start justify-between gap-2">
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold tracking-wide shadow ${CATEGORY_PILL[event.category]}`}
            >
              {event.category}
            </span>
            <div className="flex gap-1.5">
              {isSoldOut ? (
                <span className="inline-flex items-center rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white shadow">
                  Sold out
                </span>
              ) : hasStarted ? (
                <span className="inline-flex items-center rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950 shadow">
                  Started
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-ink backdrop-blur-sm">
                  {event.seatsAvailable} seats left
                </span>
              )}
            </div>
          </div>

          <div className="mt-20 space-y-3">
            <h2 className="text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl">
              {event.name}
            </h2>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-accent-400" />
                {event.venue}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-accent-400" />
                {formatEventDate(event.startsAt)}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4">
              <span className="text-xl font-extrabold text-white">
                {formatCurrency(event.ticketPrice)}
              </span>
              <div className="flex items-center gap-2">
                {onViewDetails && (
                  <button
                    type="button"
                    onClick={() => onViewDetails(event)}
                    className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
                  >
                    View details
                  </button>
                )}
                <button
                  type="button"
                  disabled={isDisabled}
                  onClick={() => onBook(event)}
                  className="rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-4 py-2 text-sm font-bold text-white shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-slate-600 disabled:from-slate-600 disabled:to-slate-600 disabled:opacity-70"
                >
                  Book tickets
                </button>
              </div>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-surface-border bg-surface shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative h-44 overflow-hidden bg-slate-900">
        <img
          src={photoUrl}
          alt={event.name}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />
        <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide shadow ${CATEGORY_PILL[event.category]}`}
          >
            {event.category}
          </span>
          <div className="flex gap-1.5">
            {isSoldOut && (
              <span className="inline-flex items-center rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow">
                Sold out
              </span>
            )}
            {hasStarted && (
              <span className="inline-flex items-center rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-950 shadow">
                Started
              </span>
            )}
          </div>
        </div>
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs font-semibold text-white">
          <span>{formatEventDate(event.startsAt)}</span>
          {!isDisabled && (
            <span className="rounded-full bg-black/55 px-2 py-0.5 backdrop-blur-sm">
              {event.seatsAvailable} left
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h2 className="line-clamp-1 text-base font-extrabold text-ink">{event.name}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-ink-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-500" />
            <span className="truncate">{event.venue}</span>
          </p>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-surface-border pt-3">
          <span className="text-base font-extrabold text-ink">
            {formatCurrency(event.ticketPrice)}
          </span>
          <div className="flex items-center gap-1.5">
            {onViewDetails && (
              <button
                type="button"
                onClick={() => onViewDetails(event)}
                className="rounded-lg border border-surface-border bg-surface-muted px-2.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-surface-elevated"
              >
                View details
              </button>
            )}
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => onBook(event)}
              className="rounded-lg bg-gradient-to-r from-brand-600 to-orange-500 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-500"
            >
              Book tickets
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
