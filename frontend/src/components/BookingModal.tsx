import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Minus, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { bookEvent } from '../api/bookings';
import { ApiClientError } from '../api/client';
import type { EventItem } from '../api/events';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatEventDate } from '../lib/formatters';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
}

export function BookingModal({ event, onClose }: BookingModalProps) {
  const [tickets, setTickets] = useState(1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const mutation = useMutation({
    mutationFn: () => bookEvent(event.id, tickets),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['events'] }),
        queryClient.invalidateQueries({ queryKey: ['bookings'] }),
      ]);
      showToast('success', `Booked ${tickets} ticket(s) for ${event.name}`);
      onClose();
    },
    onError: (err) => {
      const msg =
        err instanceof ApiClientError ? err.message : 'Booking failed. Please try again.';
      setErrorMessage(msg);
    },
  });

  const maxSeats = Math.max(1, event.seatsAvailable);
  const totalAmount = event.ticketPrice * tickets;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-surface-border bg-surface p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="booking-modal-title" className="text-lg font-bold text-ink">
              Book Tickets
            </h2>
            <p className="mt-0.5 text-sm text-ink-muted">{event.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking modal"
            className="rounded-lg p-1 text-ink-muted hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-lg bg-surface-muted p-3 text-sm text-ink-muted">
          <p>
            <strong className="text-ink">Venue:</strong> {event.venue}
          </p>
          <p className="mt-1">
            <strong className="text-ink">Date:</strong> {formatEventDate(event.startsAt)}
          </p>
          <p className="mt-1">
            <strong className="text-ink">Available:</strong> {event.seatsAvailable} seats
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {errorMessage}
          </div>
        )}

        <div className="mt-5 flex items-center justify-between">
          <span className="text-sm font-medium text-ink">Number of tickets</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Decrease tickets"
              disabled={tickets <= 1 || mutation.isPending}
              onClick={() => setTickets((t) => Math.max(1, t - 1))}
              className="rounded-lg border border-surface-border p-2 text-ink hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-8 text-center text-base font-semibold text-ink">{tickets}</span>
            <button
              type="button"
              aria-label="Increase tickets"
              disabled={tickets >= maxSeats || mutation.isPending}
              onClick={() => setTickets((t) => Math.min(maxSeats, t + 1))}
              className="rounded-lg border border-surface-border p-2 text-ink hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-surface-border pt-4">
          <span className="text-sm font-medium text-ink-muted">Total</span>
          <span data-testid="live-total" className="text-lg font-bold text-ink">
            {formatCurrency(totalAmount)}
          </span>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-surface-border px-4 py-2 text-sm font-medium text-ink hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-50"
          >
            {mutation.isPending ? 'Booking...' : 'Confirm booking'}
          </button>
        </div>
      </div>
    </div>
  );
}
