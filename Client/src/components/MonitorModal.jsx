import { useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { useCreateMonitor, useUpdateMonitor } from "../hooks/useMonitors";

function getInitialFormState(initialMonitor) {
  return {
    name: initialMonitor?.name ?? "",
    url: initialMonitor?.url ?? "",
    method: initialMonitor?.method ?? "GET",
    interval_seconds: initialMonitor?.interval_seconds ?? 60,
    timeout_ms: initialMonitor?.timeout_ms ?? 5000,
    expected_status: initialMonitor?.expected_status ?? 200,
    alert_emails: initialMonitor?.alert_emails ?? "",
    is_active: initialMonitor?.is_active ?? true,
  };
}

export default function MonitorModal({
  isOpen,
  onClose,
  initialMonitor = null,
}) {
  const isEditing = Boolean(initialMonitor);
  const createMonitor = useCreateMonitor();
  const updateMonitor = useUpdateMonitor();

  const [form, setForm] = useState(() => getInitialFormState(initialMonitor));

  if (!isOpen) return null;

  const activeMutation = isEditing ? updateMonitor : createMonitor;
  const errorMessage = activeMutation.error?.message;

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    const payload = {
      name: form.name.trim(),
      url: form.url.trim(),
      method: form.method,
      interval_seconds: Number(form.interval_seconds),
      timeout_ms: Number(form.timeout_ms),
      expected_status: Number(form.expected_status),
      alert_emails: form.alert_emails.trim() ? form.alert_emails.trim() : null,
      is_active: form.is_active,
    };

    if (isEditing) {
      updateMonitor.mutate(
        { id: initialMonitor.id, data: payload },
        { onSuccess: () => onClose() },
      );
    } else {
      createMonitor.mutate(payload, { onSuccess: () => onClose() });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              {isEditing ? "Edit Monitor" : "Add New Monitor"}
            </h2>
            <p className="text-xs text-slate-400">
              Configure target endpoint, check frequency, and alert email.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {errorMessage && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-400">
              Monitor Name
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="Production API"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-400">
                Method
              </label>
              <select
                value={form.method}
                onChange={(e) => updateField("method", e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              >
                <option value="GET">GET</option>
                <option value="HEAD">HEAD</option>
                <option value="POST">POST</option>
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-400">
                Target URL
              </label>
              <input
                type="url"
                required
                value={form.url}
                onChange={(e) => updateField("url", e.target.value)}
                placeholder="https://api.example.com/health"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-400">
                Interval (sec)
              </label>
              <input
                type="number"
                min={30}
                max={86400}
                required
                value={form.interval_seconds}
                onChange={(e) =>
                  updateField("interval_seconds", e.target.value)
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-400">
                Timeout (ms)
              </label>
              <input
                type="number"
                min={1000}
                max={30000}
                step={500}
                required
                value={form.timeout_ms}
                onChange={(e) => updateField("timeout_ms", e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-400">
                Expected Status
              </label>
              <input
                type="number"
                min={100}
                max={599}
                required
                value={form.expected_status}
                onChange={(e) => updateField("expected_status", e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-400">
              Alert Email (optional — defaults to your account email)
            </label>
            <input
              type="email"
              value={form.alert_emails}
              onChange={(e) => updateField("alert_emails", e.target.value)}
              placeholder="alerts@example.com"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => updateField("is_active", e.target.checked)}
              className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-emerald-500 focus:ring-emerald-500"
            />
            <span>Monitor is active (run scheduled checks)</span>
          </label>

          <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={activeMutation.isPending}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {activeMutation.isPending
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Create Monitor"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
