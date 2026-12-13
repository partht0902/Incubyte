import { Calendar, Clock, MapPin, Ticket, X } from 'lucide-react';
import { useEffect } from 'react';
import type { EventItem } from '../api/events';
import { getEventImage } from '../lib/eventImages';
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
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-detail-title"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-surface-border bg-surface shadow-2xl">
        <div className="relative h-48 bg-slate-900">
          <img
            src={getEventImage(event.category)}
            alt={event.name}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/20" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event details"
            className="absolute right-4 top-4 rounded-full bg-black/50 p-1.5 text-white backdrop-blur-sm hover:bg-black/75"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="absolute bottom-4 left-6 right-6">
            <p className="text-[11px] font-bold uppercase tracking-widest text-accent-400">
              Event Details • {event.category}
            </p>
            <h2 id="event-detail-title" className="mt-1 text-2xl font-extrabold text-white">
              {event.name}
            </h2>
          </div>
        </div>

        <div className="p-6">
          <dl className="grid grid-cols-1 gap-3 rounded-2xl bg-surface-muted p-4 text-sm sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
              <div>
                <dt className="text-xs text-ink-muted">Venue</dt>
                <dd className="font-semibold text-ink">{event.venue}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
              <div>
                <dt className="text-xs text-ink-muted">Date &amp; time</dt>
                <dd className="font-semibold text-ink">{formatEventDate(event.startsAt)}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
              <div>
                <dt className="text-xs text-ink-muted">Countdown</dt>
                <dd className="font-semibold text-ink">{getRelativeStartLabel(event.startsAt)}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Ticket className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" />
              <div>
                <dt className="text-xs text-ink-muted">Availability</dt>
                <dd className="font-semibold text-ink">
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
                className="h-full rounded-full bg-gradient-to-r from-brand-500 to-accent-500 transition-all"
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
                className="rounded-xl border border-surface-border bg-surface-muted px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-elevated"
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
                className="rounded-xl bg-gradient-to-r from-brand-600 to-orange-500 px-5 py-2 text-sm font-bold text-white shadow-md hover:brightness-110 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-500"
              >
                Book tickets
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
