export function EventCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft animate-pulse">
      <div className="h-36 bg-slate-200" />
      <div className="p-5 space-y-3">
        <div className="h-5 w-3/4 rounded bg-slate-200" />
        <div className="h-4 w-1/2 rounded bg-slate-100" />
        <div className="h-4 w-2/3 rounded bg-slate-100" />
        <div className="pt-3">
          <div className="h-10 w-full rounded-xl bg-slate-200" />
        </div>
      </div>
    </div>
  );
}
