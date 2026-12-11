import { Ticket } from "lucide-react";
import { Link } from "react-router-dom";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 text-slate-900">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Ticket className="h-4 w-4" />
          </span>
          <span className="font-bold tracking-tight">EventSphere</span>
          <span className="text-sm text-slate-500">— Live Event Ticketing</span>
        </div>

        <div className="flex items-center gap-6 text-sm text-slate-600">
          <Link to="/events" className="hover:text-indigo-600 transition-colors">
            Events
          </Link>
          <Link to="/my-bookings" className="hover:text-indigo-600 transition-colors">
            My Bookings
          </Link>
          <span className="text-slate-400">
            &copy; {new Date().getFullYear()} EventSphere
          </span>
        </div>
      </div>
    </footer>
  );
}
