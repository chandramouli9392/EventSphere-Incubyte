import { motion } from "framer-motion";
import { ArrowRight, Calendar, MapPin, Users } from "lucide-react";
import { Link } from "react-router-dom";
import type { EventItem } from "../types";
import {
  formatCurrency,
  formatEventDate,
  getCategoryStyle,
  isEventPast,
} from "../utils/format";

interface EventCardProps {
  event: EventItem;
  index?: number;
}

export function EventCard({ event, index = 0 }: EventCardProps) {
  const style = getCategoryStyle(event.category);
  const past = isEventPast(event.event_datetime);
  const soldOut = event.available_seats <= 0;
  const unavailable = past || soldOut;

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.05, 0.3) }}
      whileHover={{ y: -4 }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft transition-shadow hover:shadow-xl"
    >
      {/* Visual category header */}
      <div className={`relative h-36 bg-gradient-to-br ${style.gradient} p-5 text-white`}>
        <div className="flex items-start justify-between">
          <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider backdrop-blur-sm">
            {style.label}
          </span>
          <span className="rounded-lg bg-slate-950/35 px-2.5 py-1 text-xs font-mono font-medium backdrop-blur-sm">
            {event.event_code}
          </span>
        </div>

        <div className="mt-6 flex items-baseline justify-between">
          <span className="text-2xl font-bold tracking-tight tabular-nums">
            {formatCurrency(event.ticket_price)}
          </span>
          <span className="text-xs font-medium text-white/85">per ticket</span>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-2 text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
          {event.name}
        </h3>

        <div className="mt-3 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-indigo-500" />
            <span>{formatEventDate(event.event_datetime)}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-indigo-500" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-indigo-500" />
            <span className="tabular-nums">
              {soldOut ? (
                <span className="font-semibold text-rose-600">Sold out</span>
              ) : (
                <>
                  <span className="font-semibold text-slate-900">
                    {event.available_seats}
                  </span>{" "}
                  of {event.total_seats} seats left
                </>
              )}
            </span>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100">
          {unavailable ? (
            <button
              type="button"
              disabled
              className="w-full cursor-not-allowed rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-400"
            >
              {past ? "Event Started" : "Sold Out"}
            </button>
          ) : (
            <Link
              to={`/events/${event.id}`}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-600"
            >
              Book Tickets
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
      </div>
    </motion.article>
  );
}
