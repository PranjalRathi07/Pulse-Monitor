import { Activity, LogOut } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth, useLogout } from "../hooks/useAuth";

export default function Navbar() {
  const { data } = useAuth();
  const logout = useLogout();
  const navigate = useNavigate();

  const user = data?.user;

  function handleLogout() {
    logout.mutate(undefined, {
      onSuccess: () => navigate("/login", { replace: true }),
    });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-semibold tracking-tight text-white">
              PulseMonitor
            </span>
            <span className="ml-2 hidden rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-500/25 sm:inline-block">
              Live
            </span>
          </div>
        </Link>

        {user && (
          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-slate-200">{user.name}</p>
              <p className="text-xs text-slate-400">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={logout.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4 text-slate-400" />
              <span>{logout.isPending ? "Signing out..." : "Logout"}</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
