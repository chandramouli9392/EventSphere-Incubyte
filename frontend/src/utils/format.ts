export function formatCurrency(value: string | number): string {
  const numeric = typeof value === "string" ? Number.parseFloat(value) : value;
  if (Number.isNaN(numeric)) return "$0.00";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(numeric);
}

export function formatEventDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function isEventPast(iso: string): boolean {
  return new Date(iso).getTime() <= Date.now();
}

export interface CategoryStyle {
  label: string;
  gradient: string;
  badge: string;
}

const CATEGORY_MAP: Record<string, CategoryStyle> = {
  concert: {
    label: "Concert",
    gradient: "from-indigo-600 via-violet-600 to-purple-700",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  conference: {
    label: "Conference",
    gradient: "from-sky-600 via-blue-600 to-indigo-700",
    badge: "bg-sky-50 text-sky-700 border-sky-200",
  },
  sports: {
    label: "Sports",
    gradient: "from-emerald-600 via-teal-600 to-cyan-700",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  theatre: {
    label: "Theatre",
    gradient: "from-rose-600 via-pink-600 to-fuchsia-700",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
  },
  workshop: {
    label: "Workshop",
    gradient: "from-amber-500 via-orange-600 to-red-600",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
  },
};

export function getCategoryStyle(category: string): CategoryStyle {
  const key = category.trim().toLowerCase();
  return (
    CATEGORY_MAP[key] || {
      label: category.charAt(0).toUpperCase() + category.slice(1),
      gradient: "from-slate-700 via-slate-800 to-slate-900",
      badge: "bg-slate-100 text-slate-700 border-slate-200",
    }
  );
}

export const EVENT_CATEGORIES = ["concert", "conference", "sports", "theatre", "workshop"];
