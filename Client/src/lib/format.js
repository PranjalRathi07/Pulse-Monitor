export function formatDurationSeconds(totalSeconds) {
  if (totalSeconds == null) return "—";
  const sec = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;

  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${remSec}s`;
  return `${remSec}s`;
}

export function formatRelativeTime(isoDate) {
  if (!isoDate) return "Never";
  const diffSec = Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000);
  if (diffSec < 5) return "Just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function formatDateTime(isoDate) {
  if (!isoDate) return "—";
  return new Date(isoDate).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatUptime(value) {
  if (value === null || value === undefined) return "—";
  const num = Number(value);
  return Number.isNaN(num) ? "—" : `${num.toFixed(2)}%`;
}

export function getMonitorStatusMeta(monitor) {
  if (!monitor.is_active) {
    return {
      label: "Paused",
      dotClass: "bg-slate-400",
      badgeClass: "bg-slate-800 text-slate-300 border-slate-700",
    };
  }

  switch (monitor.current_status) {
    case "up":
      return {
        label: "Up",
        dotClass: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]",
        badgeClass: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30",
      };
    case "down":
      return {
        label: "Down",
        dotClass: "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.75)]",
        badgeClass: "bg-rose-500/10 text-rose-300 border-rose-500/30",
      };
    default:
      return {
        label: "Pending",
        dotClass: "bg-amber-400 animate-pulse",
        badgeClass: "bg-amber-500/10 text-amber-300 border-amber-500/30",
      };
  }
}
