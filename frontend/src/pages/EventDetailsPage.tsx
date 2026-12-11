import { motion } from "framer-motion";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  MapPin,
  Minus,
  Plus,
  Ticket,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { bookingsApi, eventsApi, extractApiError } from "../services/api";
import type { EventItem } from "../types";
import {
  formatCurrency,
  formatEventDate,
  getCategoryStyle,
  isEventPast,
} from "../utils/format";

export function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const eventId = Number(id);
  const { isAuthenticated } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tickets, setTickets] = useState<number>(1);
  const [isBooking, setIsBooking] = useState(false);

  useEffect(() => {
    if (!Number.isInteger(eventId) || eventId <= 0) {
      setError("Invalid event ID.");
      setIsLoading(false);
      return;
    }
    let active = true;
    eventsApi
      .getById(eventId)
      .then((data) => {
        if (active) setEvent(data);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, "Event not found"));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div className="h-64 animate-pulse rounded-3xl bg-slate-200" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Event unavailable</h1>
        <p className="mt-2 text-sm text-slate-600">{error || "Could not find this event."}</p>
        <Link
          to="/events"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Events
        </Link>
      </div>
    );
  }

  const style = getCategoryStyle(event.category);
  const past = isEventPast(event.event_datetime);
  const soldOut = event.available_seats <= 0;
  const invalidQty =
    !Number.isInteger(tickets) || tickets < 1 || tickets > event.available_seats;
  const bookingDisabled = !isAuthenticated || past || soldOut || invalidQty || isBooking;

  const totalPreview = Number(event.ticket_price) * (Number.isInteger(tickets) && tickets > 0 ? tickets : 0);

  let unavailableReason: string | null = null;
  if (past) {
    unavailableReason = "This event has already started. Ticket sales are closed.";
  } else if (soldOut) {
    unavailableReason = "This event is currently sold out.";
  } else if (!isAuthenticated) {
    unavailableReason = "Please sign in to your EventSphere account to book tickets.";
  } else if (invalidQty) {
    unavailableReason = `Please choose between 1 and ${event.available_seats} ticket(s).`;
  }

  const handleBook = async () => {
    if (bookingDisabled) return;
    setIsBooking(true);
    try {
      const booking = await bookingsApi.book(event.id, tickets);
      setEvent(booking.event);
      showSuccess(
        `Confirmed ${booking.tickets} ticket(s) for ${event.name}!`
      );
      navigate("/my-bookings");
    } catch (err) {
      showError(extractApiError(err, "Unable to complete booking"));
    } finally {
      setIsBooking(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to="/events"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Events
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-soft"
      >
        {/* Banner */}
        <div className={`bg-gradient-to-br ${style.gradient} p-8 text-white sm:p-10`}>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-white/20 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider backdrop-blur-sm">
              {style.label}
            </span>
            <span className="rounded-lg bg-slate-950/35 px-3 py-1 font-mono text-xs font-medium">
              {event.event_code}
            </span>
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {event.name}
          </h1>
        </div>

        <div className="grid gap-8 p-8 lg:grid-cols-5">
          {/* Event Details */}
          <div className="space-y-6 lg:col-span-3">
            <h2 className="text-lg font-bold text-slate-900">Event Information</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Calendar className="h-4 w-4 text-indigo-600" />
                  Date &amp; Time
                </div>
                <p className="mt-1.5 font-semibold text-slate-900">
                  {formatEventDate(event.event_datetime)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <MapPin className="h-4 w-4 text-indigo-600" />
                  Venue
                </div>
                <p className="mt-1.5 font-semibold text-slate-900">{event.venue}</p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Ticket className="h-4 w-4 text-indigo-600" />
                  Ticket Price
                </div>
                <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
                  {formatCurrency(event.ticket_price)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Users className="h-4 w-4 text-indigo-600" />
                  Availability
                </div>
                <p className="mt-1.5 font-semibold text-slate-900 tabular-nums">
                  {soldOut ? (
                    <span className="text-rose-600">Sold out</span>
                  ) : (
                    `${event.available_seats} / ${event.total_seats} seats available`
                  )}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-4 text-sm text-emerald-900">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Instant Atomic Confirmation
              </div>
              <p className="mt-1 text-emerald-800">
                Seats are reserved immediately in a database transaction. Eligible bookings
                can be cancelled anytime before the event starts.
              </p>
            </div>
          </div>

          {/* Booking Box */}
          <div className="lg:col-span-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
              <h2 className="text-lg font-bold text-slate-900">Reserve Tickets</h2>

              <div className="mt-5">
                <label
                  htmlFor="ticket-quantity"
                  className="block text-sm font-medium text-slate-700"
                >
                  Number of tickets
                </label>
                <div className="mt-2 flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Decrease ticket quantity"
                    disabled={past || soldOut || tickets <= 1}
                    onClick={() => setTickets((t) => Math.max(1, t - 1))}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    id="ticket-quantity"
                    type="number"
                    min={1}
                    max={Math.max(1, event.available_seats)}
                    value={tickets}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setTickets(Number.isNaN(val) ? 0 : val);
                    }}
                    className="h-10 w-20 rounded-xl border border-slate-300 bg-white text-center text-sm font-bold text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Increase ticket quantity"
                    disabled={past || soldOut || tickets >= event.available_seats}
                    onClick={() =>
                      setTickets((t) => Math.min(event.available_seats, t + 1))
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-6 border-t border-slate-200 pt-4">
                <div className="flex items-center justify-between text-sm text-slate-600">
                  <span>Price per ticket</span>
                  <span className="tabular-nums">{formatCurrency(event.ticket_price)}</span>
                </div>
                <div className="mt-2 flex items-center justify-between text-base font-bold text-slate-900">
                  <span>Total</span>
                  <span className="text-xl text-indigo-600 tabular-nums">
                    {formatCurrency(totalPreview)}
                  </span>
                </div>
              </div>

              {unavailableReason && (
                <div
                  role="status"
                  className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800"
                >
                  {unavailableReason}{" "}
                  {!isAuthenticated && !past && !soldOut && (
                    <Link
                      to="/login"
                      state={{ from: `/events/${event.id}` }}
                      className="font-bold underline"
                    >
                      Sign in now
                    </Link>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={bookingDisabled}
                onClick={handleBook}
                className="mt-5 w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
              >
                {isBooking ? "Confirming Booking..." : "Book Tickets"}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
