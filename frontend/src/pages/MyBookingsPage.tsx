import { motion } from "framer-motion";
import { Calendar, MapPin, Ticket, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { useToast } from "../context/ToastContext";
import { bookingsApi, extractApiError } from "../services/api";
import type { Booking } from "../types";
import { formatCurrency, formatEventDate, isEventPast } from "../utils/format";

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingCancel, setPendingCancel] = useState<Booking | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const { showSuccess, showError } = useToast();

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await bookingsApi.getMine();
      setBookings(data);
    } catch (err) {
      setError(extractApiError(err, "Failed to load your bookings"));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async () => {
    if (!pendingCancel) return;
    setIsCancelling(true);
    try {
      const updated = await bookingsApi.cancel(pendingCancel.id);
      setBookings((prev) =>
        prev.map((b) => (b.id === updated.id ? updated : b))
      );
      showSuccess("Booking cancelled and seats restored.");
      setPendingCancel(null);
    } catch (err) {
      showError(extractApiError(err, "Unable to cancel booking"));
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            View your ticket confirmations and manage eligible cancellations
          </p>
        </div>
        <Link
          to="/events"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <Ticket className="h-4 w-4" />
          Browse More Events
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-800"
        >
          <p className="font-semibold">Unable to load bookings</p>
          <p className="mt-1 text-sm">{error}</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Ticket className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">
            No bookings yet
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Explore upcoming events and reserve your first tickets.
          </p>
          <Link
            to="/events"
            className="mt-5 inline-flex rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-600"
          >
            Explore Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking, idx) => {
            const isConfirmed = booking.status === "confirmed";
            const past = isEventPast(booking.event.event_datetime);
            const canCancel = isConfirmed && !past;

            return (
              <motion.article
                key={booking.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.04 }}
                className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${
                        isConfirmed
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      }`}
                    >
                      {booking.status}
                    </span>
                    <span className="font-mono text-xs text-slate-500">
                      Booking #{booking.id}
                    </span>
                    <span className="font-mono text-xs text-slate-400">
                      {booking.event.event_code}
                    </span>
                  </div>

                  <h2 className="text-lg font-bold text-slate-900">
                    <Link
                      to={`/events/${booking.event.id}`}
                      className="hover:text-indigo-600 transition-colors"
                    >
                      {booking.event.name}
                    </Link>
                  </h2>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-indigo-500" />
                      {formatEventDate(booking.event.event_datetime)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-4 w-4 text-indigo-500" />
                      {booking.event.venue}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500">
                    Booked on {formatEventDate(booking.booked_at)}
                  </p>
                </div>

                <div className="flex flex-row items-center justify-between gap-6 border-t border-slate-100 pt-4 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <p className="text-xs font-medium text-slate-500">
                      {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}
                    </p>
                    <p className="text-xl font-bold text-slate-900 tabular-nums">
                      {formatCurrency(booking.total_price)}
                    </p>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => setPendingCancel(booking)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                    >
                      <XCircle className="h-4 w-4" />
                      Cancel Booking
                    </button>
                  )}
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingCancel)}
        title="Cancel this booking?"
        description={
          pendingCancel
            ? `Are you sure you want to cancel ${pendingCancel.tickets} ticket(s) for "${pendingCancel.event.name}"? Your seats will be released immediately.`
            : ""
        }
        confirmLabel="Yes, cancel booking"
        cancelLabel="Keep booking"
        isLoading={isCancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => {
          if (!isCancelling) setPendingCancel(null);
        }}
      />
    </div>
  );
}
