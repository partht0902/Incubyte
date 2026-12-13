import { Calendar, Clock, MapPin, Ticket, X } from 'lucide-react';
import { useEffect } from 'react';
import type { EventItem } from '../api/events';
import { formatCurrency, formatEventDate } from '../lib/formatters';

interface EventDetailModalProps {
  event: EventItem;
  onClose: () => void;
  onBook: (event: EventItem) => void;
}

function getRelativeStartLabel(startsAtIso: string): string {
  const diffMs = new Date(startsAtIso).getTime() - Date.now();
  if (diffMs <= 0) return 'Already started';
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHours < 24) {
    return diffHours <= 1 ? 'Starts in less than an hour' : `Starts in ${diffHours} hours`;
  }
  const diffDays = Math.ceil(diffHours / 24);
  return diffDays === 1 ? 'Starts tomorrow' : `Starts in ${diffDays} days`;
}

export function EventDetailModal({ event, onClose, onBook }: EventDetailModalProps) {
  const isSoldOut = event.seatsAvailable === 0;
  const hasStarted = new Date(event.startsAt).getTime() <= Date.now();
  const isDisabled = isSoldOut || hasStarted;
  const bookedPercent =
    event.totalSeats > 0
      ? Math.round(((event.totalSeats - event.seatsAvailable) / event.totalSeats) * 100)
      : 100;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-detail-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-surface-border bg-surface p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-400">
              Event Details
            </p>
            <h2 id="event-detail-title" className="mt-1 text-2xl font-extrabold text-ink">
              {event.name}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-brand-500/30 bg-brand-500/10 px-2.5 py-0.5 text-xs font-semibold text-brand-400">
                {event.category}
              </span>
              <span className="font-mono text-xs text-ink-muted">{event.code}</span>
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

          <button
            type="button"
            onClick={onClose}
            aria-label="Close event details"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-elevated hover:text-ink focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-surface-border bg-surface-elevated p-4 text-sm sm:grid-cols-2">
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
            <div>
              <dt className="text-xs text-ink-muted">Venue</dt>
              <dd className="font-medium text-ink">{event.venue}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
            <div>
              <dt className="text-xs text-ink-muted">Date &amp; time</dt>
              <dd className="font-medium text-ink">{formatEventDate(event.startsAt)}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
            <div>
              <dt className="text-xs text-ink-muted">Countdown</dt>
              <dd className="font-medium text-ink">{getRelativeStartLabel(event.startsAt)}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Ticket className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
            <div>
              <dt className="text-xs text-ink-muted">Availability</dt>
              <dd className="font-medium text-ink">
                {event.seatsAvailable} / {event.totalSeats} seats left
              </dd>
            </div>
          </div>
        </dl>

        <div className="mt-4">
          <div className="flex justify-between text-xs text-ink-muted">
            <span>Seat capacity</span>
            <span>{bookedPercent}% filled</span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
            <div
              className="h-full rounded-full bg-brand-500 transition-all"
              style={{ width: `${bookedPercent}%` }}
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-surface-border pt-4">
          <div>
            <p className="text-xs text-ink-muted">Ticket price</p>
            <p className="text-xl font-extrabold text-ink">{formatCurrency(event.ticketPrice)}</p>
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-surface-border bg-surface-elevated px-4 py-2 text-sm font-medium text-ink hover:bg-slate-800"
            >
              Close
            </button>
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => {
                onClose();
                onBook(event);
              }}
              className="rounded-lg bg-brand-500 px-5 py-2 text-sm font-bold text-slate-950 hover:bg-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:cursor-not-allowed disabled:bg-surface-elevated disabled:text-ink-muted"
            >
              Book tickets
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
