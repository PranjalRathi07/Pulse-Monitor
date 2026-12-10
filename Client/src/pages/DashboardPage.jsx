import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import Navbar from "../components/Navbar";
import MonitorModal from "../components/MonitorModal";
import {
  useDeleteMonitor,
  useMonitors,
  useUpdateMonitor,
} from "../hooks/useMonitors";
import {
  formatRelativeTime,
  formatUptime,
  getMonitorStatusMeta,
} from "../lib/format";

export default function DashboardPage() {
  const { data: monitors = [], isLoading, isError, error } = useMonitors();
  const updateMonitor = useUpdateMonitor();
  const deleteMonitor = useDeleteMonitor();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMonitor, setEditingMonitor] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const summary = useMemo(() => {
    const upCount = monitors.filter(
      (m) => m.is_active && m.current_status === "up",
    ).length;
    const downCount = monitors.filter(
      (m) => m.is_active && m.current_status === "down",
    ).length;

    const latencyValues = monitors
      .map((m) => m.avg_response_ms_24h)
      .filter((v) => typeof v === "number");
    const avgLatency =
      latencyValues.length > 0
        ? Math.round(
            latencyValues.reduce((a, b) => a + b, 0) / latencyValues.length,
          )
        : null;

    return {
      total: monitors.length,
      upCount,
      downCount,
      avgLatency,
    };
  }, [monitors]);

  const filteredMonitors = useMemo(() => {
    const query = search.trim().toLowerCase();
    return monitors.filter((m) => {
      const matchesQuery =
        !query ||
        m.name.toLowerCase().includes(query) ||
        m.url.toLowerCase().includes(query);

      if (!matchesQuery) return false;

      if (statusFilter === "paused") return !m.is_active;
      if (statusFilter === "up")
        return m.is_active && m.current_status === "up";
      if (statusFilter === "down")
        return m.is_active && m.current_status === "down";
      return true;
    });
  }, [monitors, search, statusFilter]);

  function openCreateModal() {
    setEditingMonitor(null);
    setIsModalOpen(true);
  }

  function openEditModal(monitor) {
    setEditingMonitor(monitor);
    setIsModalOpen(true);
  }

  function togglePause(monitor) {
    updateMonitor.mutate({
      id: monitor.id,
      data: { is_active: !monitor.is_active },
    });
  }

  function handleDelete(id) {
    deleteMonitor.mutate(id, {
      onSuccess: () => setConfirmDeleteId(null),
    });
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Monitors Overview
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Real-time availability, latency, and incident tracking across your
              endpoints.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            <Plus className="h-4 w-4" />
            <span>Add Monitor</span>
          </button>
        </div>

        {/* Summary Cards */}
        <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-400">
              <span>Total Monitors</span>
              <Activity className="h-4 w-4 text-slate-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white">
              {summary.total}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-400">
              <span>Operational</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-emerald-400">
              {summary.upCount}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-400">
              <span>Down</span>
              <AlertTriangle className="h-4 w-4 text-rose-400" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-rose-400">
              {summary.downCount}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-400">
              <span>Avg 24h Latency</span>
              <Clock className="h-4 w-4 text-sky-400" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-white">
              {summary.avgLatency != null ? `${summary.avgLatency} ms` : "—"}
            </p>
          </div>
        </section>

        {/* Search & Filter */}
        <section className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search monitors by name or URL..."
              className="w-full rounded-lg border border-slate-800 bg-slate-900/80 py-2 pl-9 pr-3 text-sm placeholder-slate-500 outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 p-1">
            {["all", "up", "down", "paused"].map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setStatusFilter(filter)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition ${
                  statusFilter === filter
                    ? "bg-slate-800 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </section>

        {/* Monitor List */}
        <section className="mt-6">
          {isLoading ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-10 text-center text-sm text-slate-400">
              Loading monitors...
            </div>
          ) : isError ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
              Failed to load monitors: {error.message}
            </div>
          ) : filteredMonitors.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/30 p-12 text-center">
              <Activity className="mx-auto h-10 w-10 text-slate-600" />
              <h3 className="mt-3 text-base font-medium text-slate-200">
                {monitors.length === 0
                  ? "No monitors yet"
                  : "No monitors match your filter"}
              </h3>
              <p className="mt-1 text-sm text-slate-400">
                {monitors.length === 0
                  ? "Add your first website or API endpoint to start uptime tracking."
                  : "Try clearing your search or status filter."}
              </p>
              {monitors.length === 0 && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
                >
                  <Plus className="h-4 w-4" />
                  <span>Create Monitor</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMonitors.map((monitor) => {
                const status = getMonitorStatusMeta(monitor);
                const isConfirmingDelete = confirmDeleteId === monitor.id;

                return (
                  <div
                    key={monitor.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4 transition hover:border-slate-700 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${status.dotClass}`}
                        />
                        <Link
                          to={`/monitors/${monitor.id}`}
                          className="truncate text-base font-semibold text-white hover:text-emerald-400"
                        >
                          {monitor.name}
                        </Link>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${status.badgeClass}`}
                        >
                          {status.label}
                        </span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-mono text-slate-300">
                          {monitor.method}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                        <a
                          href={monitor.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 truncate hover:text-slate-200"
                        >
                          <span className="truncate">{monitor.url}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                        <span>Every {monitor.interval_seconds}s</span>
                        <span>
                          Last check:{" "}
                          {formatRelativeTime(monitor.last_checked_at)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
                      <div className="flex items-center gap-5 text-right">
                        <div>
                          <p className="text-[11px] uppercase tracking-wide text-slate-500">
                            24h Uptime
                          </p>
                          <p className="text-sm font-semibold text-slate-100">
                            {formatUptime(monitor.uptime_24h)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] uppercase tracking-wide text-slate-500">
                            Avg Latency
                          </p>
                          <p className="text-sm font-semibold text-slate-100">
                            {monitor.avg_response_ms_24h != null
                              ? `${monitor.avg_response_ms_24h} ms`
                              : "—"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => togglePause(monitor)}
                          title={monitor.is_active ? "Pause" : "Resume"}
                          className="rounded-lg border border-slate-700/80 bg-slate-950 p-2 text-slate-300 transition hover:border-slate-600 hover:text-white"
                        >
                          {monitor.is_active ? (
                            <Pause className="h-4 w-4" />
                          ) : (
                            <Play className="h-4 w-4 text-emerald-400" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(monitor)}
                          title="Edit monitor"
                          className="rounded-lg border border-slate-700/80 bg-slate-950 p-2 text-slate-300 transition hover:border-slate-600 hover:text-white"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(monitor.id)}
                              disabled={deleteMonitor.isPending}
                              className="rounded-lg bg-rose-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-slate-700 px-2 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(monitor.id)}
                            title="Delete monitor"
                            className="rounded-lg border border-slate-700/80 bg-slate-950 p-2 text-slate-400 transition hover:border-rose-500/40 hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <MonitorModal
        key={editingMonitor?.id ?? (isModalOpen ? "create" : "closed")}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialMonitor={editingMonitor}
      />
    </div>
  );
}
