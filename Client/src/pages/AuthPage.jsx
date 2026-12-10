import { useState } from "react";
import { Activity, AlertCircle } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import { useAuth, useLogin, useRegister } from "../hooks/useAuth";

export default function AuthPage({ mode = "login" }) {
  const isRegister = mode === "register";
  const { data: authData, isLoading: authLoading } = useAuth();
  const loginMutation = useLogin();
  const registerMutation = useRegister();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  if (!authLoading && authData?.user) {
    return <Navigate to="/" replace />;
  }

  const activeMutation = isRegister ? registerMutation : loginMutation;
  const errorMessage = activeMutation.error?.message;

  function handleSubmit(e) {
    e.preventDefault();
    if (isRegister) {
      registerMutation.mutate({ name, email, password });
    } else {
      loginMutation.mutate({ email, password });
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/70 p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-white">PulseMonitor</h1>
            <p className="text-xs text-slate-400">
              API Monitoring &amp; Uptime Tracking
            </p>
          </div>
        </div>

        <h2 className="text-lg font-medium text-slate-100">
          {isRegister ? "Create your account" : "Welcome back"}
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          {isRegister
            ? "Start tracking website uptime, latency, and downtime incidents."
            : "Sign in to view your monitors and incident history."}
        </p>

        {errorMessage && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {isRegister && (
            <div>
              <label
                htmlFor="name"
                className="mb-1.5 block text-sm font-medium text-slate-300"
              >
                Name
              </label>
              <input
                id="name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Pranjal Rathi"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm placeholder-slate-500 outline-none transition focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-slate-300"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none transition focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-slate-300"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={isRegister ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isRegister ? "Minimum 8 characters" : "••••••••"}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm placeholder-slate-500 outline-none transition focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <button
            type="submit"
            disabled={activeMutation.isPending}
            className="w-full rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {activeMutation.isPending
              ? isRegister
                ? "Creating account..."
                : "Signing in..."
              : isRegister
                ? "Create Account"
                : "Sign In"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          {isRegister ? (
            <>
              Already have an account?{" "}
              <Link
                to="/login"
                onClick={() => activeMutation.reset()}
                className="font-medium text-emerald-400 hover:text-emerald-300"
              >
                Sign in
              </Link>
            </>
          ) : (
            <>
              Don&apos;t have an account?{" "}
              <Link
                to="/register"
                onClick={() => activeMutation.reset()}
                className="font-medium text-emerald-400 hover:text-emerald-300"
              >
                Create one
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
