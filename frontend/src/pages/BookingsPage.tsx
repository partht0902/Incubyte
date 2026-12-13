import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, MapPin, Ticket } from 'lucide-react';
import { useState } from 'react';
import { cancelBooking, fetchMyBookings, type BookingWithEvent } from '../api/bookings';
import { ApiClientError } from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatEventDate } from '../lib/formatters';

export function BookingsPage() {
  const [bookingToCancel, setBookingToCancel] = useState<BookingWithEvent | null>(null);
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['bookings', 'me'],
    queryFn: fetchMyBookings,
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) => cancelBooking(bookingId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['bookings'] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
      ]);
      showToast('success', 'Booking cancelled and seats restored');
      setBookingToCancel(null);
    },
    onError: (err) => {
      const msg =
        err instanceof ApiClientError ? err.message : 'Unable to cancel booking.';
      showToast('error', msg);
      setBookingToCancel(null);
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">My Bookings</h1>
        <p className="text-sm text-ink-muted">View your ticket reservations and manage cancellations.</p>
      </div>

      {isLoading && (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-xl border border-surface-border bg-slate-200/70"
            />
          ))}
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700"
        >
          Failed to load bookings: {(error as Error).message}
        </div>
      )}

      {!isLoading && !isError && data && data.bookings.length === 0 && (
        <div className="rounded-xl border border-surface-border bg-surface p-10 text-center">
          <p className="text-base font-medium text-ink">No bookings yet</p>
          <p className="mt-1 text-sm text-ink-muted">Head over to Events to reserve your seats.</p>
        </div>
      )}

      {!isLoading && !isError && data && data.bookings.length > 0 && (
        <div className="space-y-4">
          {data.bookings.map((booking) => {
            const eventStarted = new Date(booking.event.startsAt).getTime() <= Date.now();
            const canCancel = booking.status === 'CONFIRMED' && !eventStarted;

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-surface-border bg-surface p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-ink">{booking.event.name}</h2>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        booking.status === 'CONFIRMED'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-surface-elevated text-ink-muted'
                      }`}
                    >
                      {booking.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      {booking.event.venue}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-slate-400" />
                      {formatEventDate(booking.event.startsAt)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Ticket className="h-4 w-4 text-slate-400" />
                      {booking.tickets} ticket(s)
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 border-t border-surface-border pt-3 sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-ink-muted">Total paid</p>
                    <p className="text-base font-bold text-ink">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => setBookingToCancel(booking)}
                      className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-sm font-semibold text-red-300 hover:bg-red-500/20 focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                      Cancel booking
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {bookingToCancel && (
        <ConfirmDialog
          title="Cancel booking?"
          description={`Are you sure you want to cancel ${bookingToCancel.tickets} ticket(s) for ${bookingToCancel.event.name}?`}
          confirmLabel="Yes, cancel booking"
          isPending={cancelMutation.isPending}
          onCancel={() => setBookingToCancel(null)}
          onConfirm={() => cancelMutation.mutate(bookingToCancel.id)}
        />
      )}
    </div>
  );
}
