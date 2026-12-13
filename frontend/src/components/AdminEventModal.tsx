import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiClientError } from '../api/client';
import { createEvent, updateEvent, type EventItem } from '../api/events';
import { useToast } from '../context/ToastContext';

const eventFormSchema = z.object({
  code: z.string().trim().min(1, 'Event code is required').max(50),
  name: z.string().trim().min(1, 'Event name is required').max(200),
  venue: z.string().trim().min(1, 'Venue is required').max(200),
  category: z.enum(['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE']),
  startsAt: z.string().min(1, 'Start date & time is required'),
  ticketPriceInr: z.coerce.number().min(0, 'Price must be 0 or greater'),
  totalSeats: z.coerce.number().int().min(1, 'Must have at least 1 seat'),
});

type EventFormValues = z.infer<typeof eventFormSchema>;

interface AdminEventModalProps {
  existing?: EventItem;
  onClose: () => void;
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AdminEventModal({ existing, onClose }: AdminEventModalProps) {
  const isEditing = Boolean(existing);
  const [serverError, setServerError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: existing
      ? {
          code: existing.code,
          name: existing.name,
          venue: existing.venue,
          category: existing.category,
          startsAt: toDatetimeLocalValue(existing.startsAt),
          ticketPriceInr: existing.ticketPrice / 100,
          totalSeats: existing.totalSeats,
        }
      : {
          code: '',
          name: '',
          venue: '',
          category: 'CONCERT',
          startsAt: '',
          ticketPriceInr: 0,
          totalSeats: 100,
        },
  });

  const mutation = useMutation({
    mutationFn: (values: EventFormValues) => {
      const payload = {
        code: values.code,
        name: values.name,
        venue: values.venue,
        category: values.category,
        startsAt: new Date(values.startsAt).toISOString(),
        ticketPrice: Math.round(values.ticketPriceInr * 100),
        totalSeats: values.totalSeats,
      };
      return existing ? updateEvent(existing.id, payload) : createEvent(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      showToast('success', isEditing ? 'Event updated' : 'Event created');
      onClose();
    },
    onError: (err) => {
      setServerError(
        err instanceof ApiClientError ? err.message : 'Unable to save event. Please try again.',
      );
    },
  });

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-event-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-surface-border bg-surface p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 id="admin-event-modal-title" className="text-lg font-bold text-ink">
            {isEditing ? 'Edit Event' : 'Create Event'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-ink-muted hover:bg-surface-elevated hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300"
          >
            {serverError}
          </div>
        )}

        <form
          onSubmit={handleSubmit((vals) => {
            setServerError(null);
            mutation.mutate(vals);
          })}
          noValidate
          className="mt-4 space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="evt-code" className="block text-sm font-medium text-ink">
                Event code
              </label>
              <input
                id="evt-code"
                type="text"
                {...register('code')}
                className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-3 py-2 text-sm uppercase text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
              {errors.code && <p className="mt-1 text-xs text-red-400">{errors.code.message}</p>}
            </div>

            <div>
              <label htmlFor="evt-category" className="block text-sm font-medium text-ink">
                Category
              </label>
              <select
                id="evt-category"
                {...register('category')}
                className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              >
                <option value="CONCERT">Concert</option>
                <option value="CONFERENCE">Conference</option>
                <option value="SPORTS">Sports</option>
                <option value="THEATRE">Theatre</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="evt-name" className="block text-sm font-medium text-ink">
              Event name
            </label>
            <input
              id="evt-name"
              type="text"
              {...register('name')}
              className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
            {errors.name && <p className="mt-1 text-xs text-red-400">{errors.name.message}</p>}
          </div>

          <div>
            <label htmlFor="evt-venue" className="block text-sm font-medium text-ink">
              Venue
            </label>
            <input
              id="evt-venue"
              type="text"
              {...register('venue')}
              className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            />
            {errors.venue && <p className="mt-1 text-xs text-red-400">{errors.venue.message}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label htmlFor="evt-startsAt" className="block text-sm font-medium text-ink">
                Date &amp; time
              </label>
              <input
                id="evt-startsAt"
                type="datetime-local"
                {...register('startsAt')}
                className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
              {errors.startsAt && (
                <p className="mt-1 text-xs text-red-400">{errors.startsAt.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="evt-price" className="block text-sm font-medium text-ink">
                Ticket price (INR)
              </label>
              <input
                id="evt-price"
                type="number"
                step="0.01"
                min={0}
                {...register('ticketPriceInr')}
                className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
              {errors.ticketPriceInr && (
                <p className="mt-1 text-xs text-red-400">{errors.ticketPriceInr.message}</p>
              )}
            </div>

            <div>
              <label htmlFor="evt-seats" className="block text-sm font-medium text-ink">
                Total seats
              </label>
              <input
                id="evt-seats"
                type="number"
                min={1}
                {...register('totalSeats')}
                className="mt-1 w-full rounded-lg border border-surface-border bg-surface-elevated px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
              {errors.totalSeats && (
                <p className="mt-1 text-xs text-red-400">{errors.totalSeats.message}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-surface-border bg-surface-elevated px-4 py-2 text-sm font-medium text-ink hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-50"
            >
              {mutation.isPending ? 'Saving...' : 'Save event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
