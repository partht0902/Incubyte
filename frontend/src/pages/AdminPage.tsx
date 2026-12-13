import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, PlusCircle, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ApiClientError } from '../api/client';
import { addSeatsToEvent, deleteEvent, fetchEvents, type EventItem } from '../api/events';
import { AdminEventModal } from '../components/AdminEventModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatEventDate } from '../lib/formatters';

export function AdminPage() {
  const [modalEvent, setModalEvent] = useState<EventItem | 'new' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [addSeatsTarget, setAddSeatsTarget] = useState<EventItem | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState(10);

  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['events', 'admin'],
    queryFn: () => fetchEvents(1, 50),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteEvent(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      showToast('success', 'Event deleted');
      setDeleteTarget(null);
    },
    onError: (err) => {
      showToast('error', err instanceof ApiClientError ? err.message : 'Unable to delete event.');
      setDeleteTarget(null);
    },
  });

  const addSeatsMutation = useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) => addSeatsToEvent(id, seats),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['events'] });
      showToast('success', `Added ${seatsToAdd} seats`);
      setAddSeatsTarget(null);
    },
    onError: (err) => {
      showToast('error', err instanceof ApiClientError ? err.message : 'Unable to add seats.');
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Admin — Manage Events</h1>
          <p className="text-sm text-ink-muted">Create, update, delete, or add seats to events.</p>
        </div>
        <button
          type="button"
          onClick={() => setModalEvent('new')}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-gradient-to-r from-brand-600 to-orange-500 px-4 py-2 text-sm font-bold text-white shadow-md hover:brightness-110"
        >
          <Plus className="h-4 w-4" />
          Create event
        </button>
      </div>

      {isLoading && (
        <div className="h-48 animate-pulse rounded-xl border border-surface-border bg-slate-200/70" />
      )}

      {isError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Failed to load events: {(error as Error).message}
        </div>
      )}

      {!isLoading && !isError && data && (
        <div className="overflow-x-auto rounded-xl border border-surface-border bg-surface shadow-sm">
          <table className="min-w-full divide-y divide-surface-border text-left text-sm">
            <thead className="bg-surface-muted text-xs font-semibold uppercase text-ink-muted">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Starts at</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                    No upcoming events found.
                  </td>
                </tr>
              ) : (
                data.items.map((evt) => (
                  <tr key={evt.id} className="hover:bg-surface-muted/60">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-brand-600">
                      {evt.code}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-ink">{evt.name}</div>
                      <div className="text-xs text-ink-muted">{evt.venue}</div>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{formatEventDate(evt.startsAt)}</td>
                    <td className="px-4 py-3 font-semibold text-ink">
                      {formatCurrency(evt.ticketPrice)}
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      {evt.seatsAvailable} / {evt.totalSeats}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSeatsToAdd(10);
                            setAddSeatsTarget(evt);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-surface-muted px-2.5 py-1 text-xs font-semibold text-ink hover:bg-surface-elevated"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          Add seats
                        </button>
                        <button
                          type="button"
                          onClick={() => setModalEvent(evt)}
                          aria-label={`Edit ${evt.name}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-surface-muted px-2.5 py-1 text-xs font-semibold text-ink hover:bg-surface-elevated"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(evt)}
                          aria-label={`Delete ${evt.name}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {modalEvent && (
        <AdminEventModal
          existing={modalEvent === 'new' ? undefined : modalEvent}
          onClose={() => setModalEvent(null)}
        />
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete event?"
          description={`Are you sure you want to delete ${deleteTarget.name} (${deleteTarget.code})?`}
          confirmLabel="Yes, delete"
          isPending={deleteMutation.isPending}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
        />
      )}

      {addSeatsTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-seats-title"
        >
          <div className="w-full max-w-sm rounded-3xl border border-surface-border bg-surface p-6 shadow-2xl">
            <h2 id="add-seats-title" className="text-lg font-extrabold text-ink">
              Add seats to {addSeatsTarget.name}
            </h2>
            <div className="mt-4">
              <label htmlFor="seats-to-add" className="block text-sm font-semibold text-ink">
                Number of seats to add
              </label>
              <input
                id="seats-to-add"
                type="number"
                min={1}
                value={seatsToAdd}
                onChange={(e) => setSeatsToAdd(Math.max(1, Number(e.target.value) || 1))}
                className="mt-1 w-full rounded-xl border border-surface-border bg-surface-muted px-3 py-2 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setAddSeatsTarget(null)}
                className="rounded-xl border border-surface-border bg-surface-muted px-4 py-2 text-sm font-semibold text-ink hover:bg-surface-elevated"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={addSeatsMutation.isPending}
                onClick={() =>
                  addSeatsMutation.mutate({ id: addSeatsTarget.id, seats: seatsToAdd })
                }
                className="rounded-xl bg-gradient-to-r from-brand-600 to-orange-500 px-4 py-2 text-sm font-bold text-white shadow-md hover:brightness-110 disabled:opacity-50"
              >
                {addSeatsMutation.isPending ? 'Adding...' : 'Add seats'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
