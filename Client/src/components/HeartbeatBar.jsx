import { formatDateTime } from "../lib/format";

export default function HeartbeatBar({ checks = [] }) {
  const ordered = [...checks].reverse();

  if (ordered.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-800 bg-slate-950/60 px-4 py-3 text-xs text-slate-500">
        No checks recorded yet. The background worker runs every 10 seconds.
      </div>
    );
  }

  return (
    <div>
      <div className="flex h-8 items-center gap-1">
        {ordered.map((check) => {
          const tooltip = [
            check.is_up ? "UP" : "DOWN",
            check.status_code ? `HTTP ${check.status_code}` : null,
            check.response_time_ms != null
              ? `${check.response_time_ms}ms`
              : null,
            check.error_message || null,
            formatDateTime(check.checked_at),
          ]
            .filter(Boolean)
            .join(" • ");

          return (
            <div
              key={check.id}
              title={tooltip}
              className={`h-full flex-1 max-w-3 rounded-sm transition-transform hover:scale-y-110 ${
                check.is_up
                  ? "bg-emerald-500/85 hover:bg-emerald-400"
                  : "bg-rose-500/90 hover:bg-rose-400"
              }`}
            />
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
        <span>Oldest ({ordered.length} checks)</span>
        <span>Latest</span>
      </div>
    </div>
  );
}
