export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    Pending: "bg-amber-100 text-amber-800 border-amber-200",
    Approved: "bg-emerald-100 text-emerald-800 border-emerald-200",
    Rejected: "bg-rose-100 text-rose-800 border-rose-200",
    Completed: "bg-sky-100 text-sky-800 border-sky-200",
    Rescheduled: "bg-violet-100 text-violet-800 border-violet-200",
    Ongoing: "bg-blue-100 text-blue-800 border-blue-200",
    Active: "bg-emerald-100 text-emerald-800 border-emerald-200",
    Inactive: "bg-slate-100 text-slate-700 border-slate-200",
    Present: "bg-emerald-100 text-emerald-800 border-emerald-200",
    Absent: "bg-rose-100 text-rose-800 border-rose-200",
    New: "bg-blue-100 text-blue-800 border-blue-200",
    Reviewed: "bg-slate-100 text-slate-700 border-slate-200",
    "Counseling Needed": "bg-rose-100 text-rose-800 border-rose-200",
    Normal: "bg-emerald-100 text-emerald-800 border-emerald-200",
    "Absent Today": "bg-orange-100 text-orange-800 border-orange-200",
  };
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${map[status] ?? "bg-muted text-foreground border-border"}`}>
      {status}
    </span>
  );
}