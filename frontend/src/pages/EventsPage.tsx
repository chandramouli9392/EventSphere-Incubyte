import { CalendarSearch, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { EventCard } from "../components/EventCard";
import { EventCardSkeleton } from "../components/EventCardSkeleton";
import { eventsApi, extractApiError } from "../services/api";
import type { EventItem } from "../types";
import { EVENT_CATEGORIES } from "../utils/format";

type SortOption = "date_asc" | "price_asc" | "price_desc" | "seats_desc";

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [name, setName] = useState(() => searchParams.get("name") || "");
  const [venue, setVenue] = useState(() => searchParams.get("venue") || "");
  const [category, setCategory] = useState(() => searchParams.get("category") || "");
  const [startDate, setStartDate] = useState(() => searchParams.get("start_date") || "");
  const [endDate, setEndDate] = useState(() => searchParams.get("end_date") || "");
  const [minPrice, setMinPrice] = useState(() => searchParams.get("min_price") || "");
  const [maxPrice, setMaxPrice] = useState(() => searchParams.get("max_price") || "");
  const [sortBy, setSortBy] = useState<SortOption>("date_asc");

  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const hasFilters = Boolean(
        name.trim() ||
          venue.trim() ||
          category.trim() ||
          startDate ||
          endDate ||
          minPrice ||
          maxPrice
      );
      const data = hasFilters
        ? await eventsApi.search({
            name: name.trim() || undefined,
            venue: venue.trim() || undefined,
            category: category.trim() || undefined,
            start_date: startDate ? new Date(`${startDate}T00:00:00Z`).toISOString() : undefined,
            end_date: endDate ? new Date(`${endDate}T23:59:59Z`).toISOString() : undefined,
            min_price: minPrice || undefined,
            max_price: maxPrice || undefined,
          })
        : await eventsApi.getUpcoming();
      setEvents(data);
    } catch (err) {
      setError(extractApiError(err, "Failed to load events"));
    } finally {
      setIsLoading(false);
    }
  }, [name, venue, category, startDate, endDate, minPrice, maxPrice]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleApplyFilters = (e: FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (name.trim()) next.set("name", name.trim());
    if (venue.trim()) next.set("venue", venue.trim());
    if (category.trim()) next.set("category", category.trim());
    if (startDate) next.set("start_date", startDate);
    if (endDate) next.set("end_date", endDate);
    if (minPrice) next.set("min_price", minPrice);
    if (maxPrice) next.set("max_price", maxPrice);
    setSearchParams(next);
    fetchEvents();
  };

  const handleReset = () => {
    setName("");
    setVenue("");
    setCategory("");
    setStartDate("");
    setEndDate("");
    setMinPrice("");
    setMaxPrice("");
    setSortBy("date_asc");
    setSearchParams({});
  };

  const sortedEvents = useMemo(() => {
    const copy = [...events];
    copy.sort((a, b) => {
      if (sortBy === "price_asc") {
        return Number(a.ticket_price) - Number(b.ticket_price);
      }
      if (sortBy === "price_desc") {
        return Number(b.ticket_price) - Number(a.ticket_price);
      }
      if (sortBy === "seats_desc") {
        return b.available_seats - a.available_seats;
      }
      return new Date(a.event_datetime).getTime() - new Date(b.event_datetime).getTime();
    });
    return copy;
  }, [events, sortBy]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          Discover Upcoming Events
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Filter by name, venue, category, date range, or ticket price
        </p>
      </div>

      {/* Filter Panel */}
      <form
        onSubmit={handleApplyFilters}
        className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
            Search &amp; Filters
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset all
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-name" className="block text-xs font-medium text-slate-600">
              Event name
            </label>
            <div className="relative mt-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="filter-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Symphony"
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="filter-venue" className="block text-xs font-medium text-slate-600">
              Venue
            </label>
            <input
              id="filter-venue"
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="e.g. Madison Square"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-category" className="block text-xs font-medium text-slate-600">
              Category
            </label>
            <select
              id="filter-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All categories</option>
              {EVENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.charAt(0).toUpperCase() + cat.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-sort" className="block text-xs font-medium text-slate-600">
              Sort by
            </label>
            <select
              id="filter-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="date_asc">Date (Soonest first)</option>
              <option value="price_asc">Price (Low to High)</option>
              <option value="price_desc">Price (High to Low)</option>
              <option value="seats_desc">Most seats available</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-start-date" className="block text-xs font-medium text-slate-600">
              From date
            </label>
            <input
              id="filter-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-end-date" className="block text-xs font-medium text-slate-600">
              To date
            </label>
            <input
              id="filter-end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-min-price" className="block text-xs font-medium text-slate-600">
              Min price ($)
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="0.01"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="0"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-max-price" className="block text-xs font-medium text-slate-600">
              Max price ($)
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="0.01"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="500"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            Apply Filters
          </button>
        </div>
      </form>

      {/* Results */}
      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <EventCardSkeleton key={idx} />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-800"
        >
          <p className="font-semibold">Could not fetch events</p>
          <p className="mt-1 text-sm">{error}</p>
        </div>
      ) : sortedEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <CalendarSearch className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">
            No matching events found
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Try widening your date range, price range, or clearing some filters.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {sortedEvents.map((event, idx) => (
            <EventCard key={event.id} event={event} index={idx} />
          ))}
        </div>
      )}
    </div>
  );
}
