import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Pause,
  Pencil,
  Play,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import Navbar from "../components/Navbar";
import MonitorModal from "../components/MonitorModal";
import HeartbeatBar from "../components/HeartbeatBar";
import ResponseTimeChart from "../components/ResponseTimeChart";
import {
  useDeleteMonitor,
  useMonitorDetail,
  useUpdateMonitor,
} from "../hooks/useMonitors";
import {
  formatDateTime,
  formatDurationSeconds,
  formatRelativeTime,
  formatUptime,
  getMonitorStatusMeta,
} from "../lib/format";

export default function MonitorDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { data, isLoading, isError, error } = useMonitorDetail(id);
  const updateMonitor = useUpdateMonitor();
  const deleteMonitor = useDeleteMonitor();

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const monitor = data?.monitor;
  const stats = data?.stats;
  const recentChecks = data?.recentChecks ?? [];
  const incidents = data?.incidents ?? [];

  function handleToggleActive() {
    if (!monitor) return;
    updateMonitor.mutate({
      id: monitor.id,
      data: { is_active: !monitor.is_active },
    });
  }

  function handleDelete() {
    if (!monitor) return;
    deleteMonitor.mutate(monitor.id, {
      onSuccess: () => navigate("/", { replace: true }),
    });
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Monitors</span>
        </Link>

        {isLoading ? (
          <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900/50 p-10 text-center text-sm text-slate-400">
            Loading monitor details...
          </div>
        ) : isError || !monitor ? (
          <div className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
            {error?.message || "Monitor not found."}
          </div>
        ) : (
          <>
            {/* Monitor Header */}
            <section className="mt-5 flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`h-3 w-3 rounded-full ${getMonitorStatusMeta(monitor).dotClass}`}
                  />
                  <h1 className="text-2xl font-semibold text-white">
                    {monitor.name}
                  </h1>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${getMonitorStatusMeta(monitor).badgeClass}`}
                  >
                    {getMonitorStatusMeta(monitor).label}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-400">
                  <a
                    href={monitor.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300"
                  >
                    <span>{monitor.url}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <span>
                    {monitor.method} • Expected HTTP {monitor.expected_status}
                  </span>
                  <span>
                    Every {monitor.interval_seconds}s • Timeout{" "}
                    {monitor.timeout_ms}ms
                  </span>
                  <span>
                    Last checked {formatRelativeTime(monitor.last_checked_at)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleActive}
                  disabled={updateMonitor.isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
                >
                  {monitor.is_active ? (
                    <>
                      <Pause className="h-4 w-4" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 text-emerald-400" />
                      <span>Resume</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setIsEditOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
                >
                  <Pencil className="h-4 w-4" />
                  <span>Edit</span>
                </button>

                {confirmDelete ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={deleteMonitor.isPending}
                      className="rounded-lg bg-rose-500 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-400"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-medium text-rose-400 transition hover:border-rose-500/40 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </section>

            {/* Uptime & Latency Cards */}
            <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Uptime (24h)
                </p>
                <p className="mt-2 text-2xl font-semibold text-white">
                  {formatUptime(stats?.uptime_24h)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Uptime (7d)
                </p>
                <p className="mt-2 text-2xl font-semibold text-white">
                  {formatUptime(stats?.uptime_7d)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Uptime (30d)
                </p>
                <p className="mt-2 text-2xl font-semibold text-white">
                  {formatUptime(stats?.uptime_30d)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Avg Latency (24h)
                </p>
                <p className="mt-2 text-2xl font-semibold text-emerald-400">
                  {stats?.avg_response_ms_24h != null
                    ? `${stats.avg_response_ms_24h} ms`
                    : "—"}
                </p>
              </div>
            </section>

            {/* Heartbeat Bar */}
            <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
              <h2 className="text-base font-semibold text-white">
                Recent Heartbeats
              </h2>
              <p className="mt-0.5 mb-4 text-xs text-slate-400">
                Each bar represents one check. Hover any bar for status code and
                latency.
              </p>
              <HeartbeatBar checks={recentChecks} />
            </section>

            {/* Response Time Chart */}
            <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
              <h2 className="text-base font-semibold text-white">
                Response Time (ms)
              </h2>
              <p className="mt-0.5 mb-3 text-xs text-slate-400">
                Latency across the last {recentChecks.length} checks.
              </p>
              <ResponseTimeChart checks={recentChecks} />
            </section>

            {/* Incident Timeline */}
            <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
              <h2 className="text-base font-semibold text-white">
                Incident History
              </h2>
              <p className="mt-0.5 mb-4 text-xs text-slate-400">
                Tracks when your endpoint went down and how long it remained
                unavailable.
              </p>

              {incidents.length === 0 ? (
                <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-400">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span>No downtime incidents recorded for this monitor.</span>
                </div>
              ) : (
                <div className="space-y-3">
                  {incidents.map((incident) => {
                    const isOngoing = !incident.resolved_at;
                    return (
                      <div
                        key={incident.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:flex-row sm:items-center"
                      >
                        <div className="flex items-start gap-3">
                          <ShieldAlert
                            className={`mt-0.5 h-5 w-5 shrink-0 ${
                              isOngoing ? "text-rose-400" : "text-amber-400"
                            }`}
                          />
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                  isOngoing
                                    ? "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30"
                                    : "bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/25"
                                }`}
                              >
                                {isOngoing ? "Ongoing" : "Resolved"}
                              </span>
                              <span className="text-sm font-medium text-slate-200">
                                {incident.cause || "Endpoint unreachable"}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-400">
                              Started: {formatDateTime(incident.started_at)}
                              {incident.resolved_at &&
                                ` • Resolved: ${formatDateTime(incident.resolved_at)}`}
                            </p>
                          </div>
                        </div>

                        <div className="text-left sm:text-right">
                          <p className="text-[11px] uppercase tracking-wide text-slate-500">
                            Duration
                          </p>
                          <p className="text-sm font-semibold text-slate-200">
                            {formatDurationSeconds(incident.duration_seconds)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Recent Checks Log */}
            <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
              <h2 className="mb-4 text-base font-semibold text-white">
                Recent Check Logs
              </h2>

              {recentChecks.length === 0 ? (
                <p className="text-sm text-slate-400">No checks logged yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-xs uppercase tracking-wide text-slate-500">
                        <th className="pb-2.5 pr-4">Time</th>
                        <th className="pb-2.5 pr-4">Status</th>
                        <th className="pb-2.5 pr-4">HTTP Code</th>
                        <th className="pb-2.5 pr-4">Latency</th>
                        <th className="pb-2.5">Message</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {recentChecks.slice(0, 20).map((check) => (
                        <tr key={check.id} className="text-slate-300">
                          <td className="py-2.5 pr-4 text-xs text-slate-400 whitespace-nowrap">
                            {formatDateTime(check.checked_at)}
                          </td>
                          <td className="py-2.5 pr-4">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                check.is_up
                                  ? "bg-emerald-500/10 text-emerald-300"
                                  : "bg-rose-500/15 text-rose-300"
                              }`}
                            >
                              {check.is_up ? "UP" : "DOWN"}
                            </span>
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-xs">
                            {check.status_code ?? "—"}
                          </td>
                          <td className="py-2.5 pr-4 text-xs">
                            {check.response_time_ms != null
                              ? `${check.response_time_ms} ms`
                              : "—"}
                          </td>
                          <td className="py-2.5 text-xs text-slate-400">
                            {check.error_message || "OK"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <MonitorModal
        key={monitor?.id ?? "edit"}
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        initialMonitor={monitor}
      />
    </div>
  );
}
