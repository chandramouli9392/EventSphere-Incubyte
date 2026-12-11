import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  Edit3,
  Layers,
  Plus,
  PlusCircle,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { useToast } from "../context/ToastContext";
import { eventsApi, extractApiError } from "../services/api";
import type { EventItem } from "../types";
import {
  EVENT_CATEGORIES,
  formatCurrency,
  formatEventDate,
  isEventPast,
} from "../utils/format";

interface EventFormState {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  event_datetime: string;
  ticket_price: string;
  total_seats: string;
}

const EMPTY_FORM: EventFormState = {
  event_code: "",
  name: "",
  venue: "",
  category: "concert",
  event_datetime: "",
  ticket_price: "",
  total_seats: "",
};

function toLocalInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

export function AdminDashboardPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [formState, setFormState] = useState<EventFormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);

  const [seatsModalEvent, setSeatsModalEvent] = useState<EventItem | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState("25");
  const [isAddingSeats, setIsAddingSeats] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { showSuccess, showError } = useToast();

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await eventsApi.getAllAdmin();
      setEvents(data);
    } catch (err) {
      showError(extractApiError(err, "Failed to load events"));
    } finally {
      setIsLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const stats = useMemo(() => {
    const total = events.length;
    const upcoming = events.filter((e) => !isEventPast(e.event_datetime)).length;
    const totalSeats = events.reduce((acc, e) => acc + e.total_seats, 0);
    const availableSeats = events.reduce((acc, e) => acc + e.available_seats, 0);
    return { total, upcoming, totalSeats, availableSeats };
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return events.filter((ev) => {
      const matchesSearch =
        !q ||
        ev.name.toLowerCase().includes(q) ||
        ev.event_code.toLowerCase().includes(q) ||
        ev.venue.toLowerCase().includes(q);
      const matchesCat =
        !categoryFilter || ev.category.toLowerCase() === categoryFilter.toLowerCase();
      return matchesSearch && matchesCat;
    });
  }, [events, searchTerm, categoryFilter]);

  const openCreateModal = () => {
    setEditingEvent(null);
    setFormState(EMPTY_FORM);
    setFormModalOpen(true);
  };

  const openEditModal = (ev: EventItem) => {
    setEditingEvent(ev);
    setFormState({
      event_code: ev.event_code,
      name: ev.name,
      venue: ev.venue,
      category: ev.category,
      event_datetime: toLocalInputValue(ev.event_datetime),
      ticket_price: String(ev.ticket_price),
      total_seats: String(ev.total_seats),
    });
    setFormModalOpen(true);
  };

  const handleSaveEvent = async (e: FormEvent) => {
    e.preventDefault();
    const price = Number(formState.ticket_price);
    const seats = Number(formState.total_seats);

    if (!formState.event_code.trim() || !formState.name.trim() || !formState.venue.trim()) {
      showError("Please fill in event code, name, and venue.");
      return;
    }
    if (!formState.event_datetime) {
      showError("Please select an event date and time.");
      return;
    }
    if (Number.isNaN(price) || price < 0) {
      showError("Ticket price must be 0 or greater.");
      return;
    }
    if (!Number.isInteger(seats) || seats < 1) {
      showError("Total seats must be a positive whole number.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        event_code: formState.event_code.trim(),
        name: formState.name.trim(),
        venue: formState.venue.trim(),
        category: formState.category.trim(),
        event_datetime: new Date(formState.event_datetime).toISOString(),
        ticket_price: price,
        total_seats: seats,
      };

      if (editingEvent) {
        const updated = await eventsApi.update(editingEvent.id, payload);
        setEvents((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        showSuccess(`Updated "${updated.name}".`);
      } else {
        const created = await eventsApi.create(payload);
        setEvents((prev) => [created, ...prev]);
        showSuccess(`Created "${created.name}".`);
      }
      setFormModalOpen(false);
    } catch (err) {
      showError(extractApiError(err, "Failed to save event"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSeats = async (e: FormEvent) => {
    e.preventDefault();
    if (!seatsModalEvent) return;
    const qty = Number(seatsToAdd);
    if (!Number.isInteger(qty) || qty < 1) {
      showError("Please enter a positive whole number of seats.");
      return;
    }

    setIsAddingSeats(true);
    try {
      const updated = await eventsApi.addSeats(seatsModalEvent.id, qty);
      setEvents((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      showSuccess(`Added ${qty} seat(s) to "${updated.name}".`);
      setSeatsModalEvent(null);
    } catch (err) {
      showError(extractApiError(err, "Failed to add seats"));
    } finally {
      setIsAddingSeats(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await eventsApi.remove(deleteTarget.id);
      setEvents((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      showSuccess(`Deleted "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err) {
      showError(extractApiError(err, "Cannot delete event"));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create events, manage schedules, and control ticket inventory
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Create Event
        </button>
      </div>

      {/* Overview Stats */}
      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total Events", value: stats.total, icon: Layers },
          { label: "Upcoming Events", value: stats.upcoming, icon: Calendar },
          { label: "Total Capacity", value: stats.totalSeats, icon: Users },
          { label: "Available Seats", value: stats.availableSeats, icon: PlusCircle },
        ].map((stat, idx) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: idx * 0.05 }}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {stat.label}
              </span>
              <stat.icon className="h-5 w-5 text-indigo-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
              {stat.value}
            </p>
          </motion.div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by event name, code, or venue..."
            aria-label="Search administrative events"
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none sm:w-48"
        >
          <option value="">All categories</option>
          {EVENT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat.charAt(0).toUpperCase() + cat.slice(1)}
            </option>
          ))}
        </select>
      </div>

      {/* Events Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Event</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Date &amp; Venue</th>
                <th className="px-5 py-3.5">Price</th>
                <th className="px-5 py-3.5">Seats (Avail / Total)</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    Loading events...
                  </td>
                </tr>
              ) : filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    No events match your filters.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{ev.name}</p>
                      <p className="font-mono text-xs text-slate-500">{ev.event_code}</p>
                    </td>
                    <td className="px-5 py-4 capitalize text-slate-700">{ev.category}</td>
                    <td className="px-5 py-4">
                      <p className="text-slate-900">{formatEventDate(ev.event_datetime)}</p>
                      <p className="text-xs text-slate-500">{ev.venue}</p>
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(ev.ticket_price)}
                    </td>
                    <td className="px-5 py-4 tabular-nums">
                      <span className="font-semibold text-slate-900">
                        {ev.available_seats}
                      </span>{" "}
                      / {ev.total_seats}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSeatsModalEvent(ev);
                            setSeatsToAdd("25");
                          }}
                          title="Add seats"
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          Seats
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(ev)}
                          title="Edit event"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ev)}
                          title="Delete event"
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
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
      </div>

      {/* Create / Edit Event Modal */}
      <AnimatePresence>
        {formModalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="event-modal-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setFormModalOpen(false)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 id="event-modal-title" className="text-lg font-bold text-slate-900">
                  {editingEvent ? "Edit Event" : "Create New Event"}
                </h2>
                <button
                  type="button"
                  onClick={() => setFormModalOpen(false)}
                  aria-label="Close modal"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSaveEvent} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ev-code" className="block text-xs font-medium text-slate-700">
                      Event Code
                    </label>
                    <input
                      id="ev-code"
                      type="text"
                      required
                      value={formState.event_code}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, event_code: e.target.value }))
                      }
                      placeholder="EVT-2026-01"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="ev-cat" className="block text-xs font-medium text-slate-700">
                      Category
                    </label>
                    <select
                      id="ev-cat"
                      value={formState.category}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, category: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {EVENT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c.charAt(0).toUpperCase() + c.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="ev-name" className="block text-xs font-medium text-slate-700">
                    Event Name
                  </label>
                  <input
                    id="ev-name"
                    type="text"
                    required
                    value={formState.name}
                    onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                    placeholder="Symphony Under the Stars"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="ev-venue" className="block text-xs font-medium text-slate-700">
                    Venue
                  </label>
                  <input
                    id="ev-venue"
                    type="text"
                    required
                    value={formState.venue}
                    onChange={(e) => setFormState((s) => ({ ...s, venue: e.target.value }))}
                    placeholder="Grand Amphitheatre"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="ev-dt" className="block text-xs font-medium text-slate-700">
                    Date &amp; Time
                  </label>
                  <input
                    id="ev-dt"
                    type="datetime-local"
                    required
                    value={formState.event_datetime}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, event_datetime: e.target.value }))
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ev-price" className="block text-xs font-medium text-slate-700">
                      Ticket Price ($)
                    </label>
                    <input
                      id="ev-price"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      value={formState.ticket_price}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, ticket_price: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="ev-seats" className="block text-xs font-medium text-slate-700">
                      Total Seats
                    </label>
                    <input
                      id="ev-seats"
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={formState.total_seats}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, total_seats: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setFormModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {isSaving
                      ? "Saving..."
                      : editingEvent
                        ? "Save Changes"
                        : "Create Event"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add Seats Modal */}
      <AnimatePresence>
        {seatsModalEvent && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-seats-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSeatsModalEvent(null)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="relative z-10 w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <h2 id="add-seats-title" className="text-lg font-bold text-slate-900">
                Add Seats
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Increase capacity for <span className="font-semibold">{seatsModalEvent.name}</span>.
              </p>

              <form onSubmit={handleAddSeats} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="seats-qty" className="block text-xs font-medium text-slate-700">
                    Additional seats
                  </label>
                  <input
                    id="seats-qty"
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={seatsToAdd}
                    onChange={(e) => setSeatsToAdd(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setSeatsModalEvent(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isAddingSeats}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {isAddingSeats ? "Updating..." : "Add Seats"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this event?"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}"? Events with existing booking history cannot be deleted.`
            : ""
        }
        confirmLabel="Delete event"
        cancelLabel="Cancel"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
