# PulseMonitor — Project Audit & Change Log

> **Purpose:** Tracks every architectural decision, database change, code edit, and bug fix across **PulseMonitor** so any developer joining the project can immediately understand what exists, why it was built that way, and what changed over time.

---

## 1. Project Snapshot

- **Goal:** Full-stack API Monitoring & Uptime Tracking Platform (track site/API availability, response latency, downtime incidents, and email alerts).
- **Frontend (`Client/`):** React 19, Vite 8, Tailwind CSS v4, TanStack Query v5.
- **Backend (`Server/`):** Node.js (ESM), Express 5, PostgreSQL (`pg`), `dbmate` migrations, `express-session` + `connect-pg-simple` (stateful auth), `bcryptjs`, `zod` v4, `cors`, `dotenv`.

### Current Folder & File Map
- `Server/server.js` — Server entry point; verifies PostgreSQL connectivity (`SELECT 1`) before starting HTTP listener on `PORT` (default `5000`).
- `Server/src/app.js` — Express app setup: CORS (`credentials: true`), JSON body parser, PostgreSQL-backed `express-session` (`pulse.sid`), mounts `/api/auth` and `/api/monitors`.
- `Server/src/config/db.js` — Shared `pg.Pool` instance reading `DATABASE_URL` from `Server/.env`.
- `Server/src/middleware/auth.validator.js` — Zod v4 schemas (`registerSchema`, `loginSchema`) with email trimming/lowercasing.
- `Server/src/middleware/monitor.validator.js` — Zod v4 schemas (`createMonitorSchema`, `updateMonitorSchema`) with HTTP/HTTPS + SSRF URL checks.
- `Server/src/middleware/requireAuth.js` — Session guard checking `req.session?.userId`.
- `Server/src/routes/auth.routes.js` — Stateful auth endpoints (`POST /register`, `POST /login`, `POST /logout`, `GET /me`).
- `Server/src/routes/monitor.routes.js` — Protected monitor CRUD + 24h/7d/30d uptime stats, recent checks, and incident history endpoints.
- `Server/src/services/mailer.service.js` — `nodemailer` SMTP transport sending DOWN and RECOVERY alerts (gracefully skipped when SMTP env vars are not set).
- `Server/src/workers/monitorWorker.js` — 10-second polling worker with concurrency batching (`BATCH_SIZE = 5`), `AbortController` timeouts, anti-flapping (`FAILURE_THRESHOLD = 2`), and transactional `incidents` tracking.
- `Server/db/migrations/` — `dbmate` SQL migrations for `users`, `session`, `monitors`, `monitor_checks`, and `incidents`.
- `Client/src/lib/api.js` — Centralized `apiFetch` helper configured with `credentials: "include"` for session cookies and JSON error handling.
- `Client/src/lib/format.js` — Shared duration, relative time, uptime percentage, and status badge formatting helpers.
- `Client/src/hooks/useAuth.js` — TanStack Query auth hooks (`useAuth`, `useLogin`, `useRegister`, `useLogout`).
- `Client/src/hooks/useMonitors.js` — TanStack Query monitor CRUD & 10s auto-refresh hooks (`useMonitors`, `useMonitorDetail`, `useCreateMonitor`, `useUpdateMonitor`, `useDeleteMonitor`).
- `Client/src/pages/AuthPage.jsx` — Sign-in and registration views backed by stateful sessions.
- `Client/src/pages/DashboardPage.jsx` — Monitors overview with summary metrics, search/status filters, pause/resume, edit, and delete actions.
- `Client/src/pages/MonitorDetailPage.jsx` — Single-monitor view with 24h/7d/30d uptime stats, heartbeat strip, latency chart, incident timeline, and recent check logs.
- `Client/src/components/` — `Navbar.jsx`, `MonitorModal.jsx`, `HeartbeatBar.jsx`, `ResponseTimeChart.jsx`.

### Current Implementation Status
- [x] **Step 1 — Database Schema & Migrations:** All 5 migrations applied to PostgreSQL.
- [x] **Step 2 — Stateful Authentication:** Implemented, fixed (`/register` parameter array), and mounted at `/api/auth` (`e162aef`).
- [x] **Step 3 — Monitors CRUD & Stats API:** Validator, CRUD + stats routes, and `/api/monitors` mount implemented (`eb8cd10`, `e2a2f96`).
- [x] **Step 4 — Background Uptime Worker & Email Alerts:** `mailer.service.js`, `monitorWorker.js`, and graceful shutdown in `server.js` implemented and tested (`746051c`, `8192f00`).
- [x] **Step 5 — React Dashboard UI:** Full React + Tailwind + TanStack Query UI built, linted, and production-built (`vite build`).

---

## 2. Change Log (Newest First)

### [2026-12-10] — React Dashboard UI Implemented (`AI`)
- **Summary:** Built the full PulseMonitor React frontend with stateful session auth, live-polling monitors dashboard, create/edit monitor modal, heartbeat bar, SVG latency chart, incident timeline, and check logs. Verified with `npm run lint` and `npm run build` in `Client/`.
- **Files Changed:**
  - `Client/package.json`, `Client/package-lock.json` *(modified)*: Installed `lucide-react` and `react-router-dom`.
  - `Client/index.html`, `Client/src/index.css`, `Client/src/main.jsx`, `Client/src/App.jsx` *(modified)*: Added dark theme defaults, global Tailwind v4 import, `QueryClientProvider`, `BrowserRouter`, and `ProtectedRoute`.
  - `Client/src/lib/api.js`, `Client/src/lib/format.js` *(created)*: Added `apiFetch` (`credentials: "include"`) and shared formatting/status helpers.
  - `Client/src/hooks/useAuth.js`, `Client/src/hooks/useMonitors.js` *(created)*: Added TanStack Query hooks with 10-second polling for live monitor/detail updates.
  - `Client/src/components/Navbar.jsx`, `Client/src/components/MonitorModal.jsx`, `Client/src/components/HeartbeatBar.jsx`, `Client/src/components/ResponseTimeChart.jsx` *(created)*: Built UI components.
  - `Client/src/pages/AuthPage.jsx`, `Client/src/pages/DashboardPage.jsx`, `Client/src/pages/MonitorDetailPage.jsx` *(created)*: Built auth, dashboard overview, and monitor detail pages.

---

### [2026-12-10] — Background Uptime Worker & Email Alerts (`Manual` — commits `746051c`, `8192f00`)
- **Summary:** Implemented SMTP email alerting (`nodemailer`), scheduled background HTTP monitor worker with transactional incident state machine, and graceful shutdown in `Server/server.js`.
- **Files Changed:**
  - `Server/package.json`, `Server/package-lock.json` *(modified)*: Added `nodemailer`.
  - `Server/src/services/mailer.service.js` *(created)*: Added `sendDownAlert` and `sendRecoveryAlert` with downtime duration formatting and unconfigured-SMTP fallback.
  - `Server/src/workers/monitorWorker.js` *(created)*: Added `startMonitorWorker` / `stopMonitorWorker`, `fetch` + `AbortController` pings, `performance.now()` latency timing, `FAILURE_THRESHOLD = 2`, and `ON CONFLICT ... WHERE resolved_at IS NULL` incident creation.
  - `Server/server.js` *(modified)*: Started worker on server listen and added `SIGINT`/`SIGTERM` shutdown (`stopMonitorWorker`, `server.close`, `pool.end`).

---

### [2026-12-06] — Monitors CRUD & Stats API Implemented (`Manual` — commits `eb8cd10`, `e2a2f96`)
- **Summary:** Built monitor validation with SSRF protection, implemented protected monitor CRUD + uptime/latency/incident stats routes, and mounted `/api/monitors` in `Server/src/app.js`.
- **Files Changed:**
  - `Server/src/middleware/monitor.validator.js` *(created)*: Added `createMonitorSchema`, `updateMonitorSchema`, and `isAllowedMonitorUrl` (blocks private/local IPs in production).
  - `Server/src/routes/monitor.routes.js` *(created)*: Added `POST /`, `GET /` (with 24h uptime & avg response time), `GET /:id` (24h/7d/30d stats, last 50 checks, last 20 incidents with duration), `PATCH /:id` (whitelisted updates), and `DELETE /:id` scoped by `req.session.userId`.
  - `Server/src/app.js` *(modified)*: Mounted `monitorRoutes` at `/api/monitors`.

---
- **Summary:** Fixed parameter array in `POST /register` (`[name, email, passwordHash]`), mounted `/api/auth` in `Server/src/app.js`, and committed `AUDIT_LOG.md`.
- **Files Changed:**
  - `Server/src/routes/auth.routes.js` *(modified)*: Fixed line 39 query parameter array and finalized `/register`, `/login`, `/logout`, `/me`.
  - `Server/src/app.js` *(modified)*: Mounted `authRoutes` at `/api/auth`.
  - `AUDIT_LOG.md` *(committed)*

---

### [2026-12-03] — Audit Log Created (`AI`)
- **Summary:** Created `AUDIT_LOG.md` at repository root to document project architecture, current status, and all historical + future changes.
- **Files Changed:**
  - `AUDIT_LOG.md` *(created)*

---

### [2026-12-03] — Auth Middleware, Validators & Config Refactor (`Manual` — commit `e88897a`)
- **Summary:** Reorganized DB config into `Server/src/config/`, configured `express-session` + `connect-pg-simple` + CORS in `app.js`, and created auth validation/guard middleware.
- **Files Changed:**
  - `Server/db.js` → `Server/src/config/db.js` *(moved)*
  - `Server/server.js` *(modified)*: Updated `db.js` import path.
  - `Server/src/app.js` *(modified)*: Configured `cors({ origin, credentials: true })` and PostgreSQL session store (`pulse.sid`, `httpOnly`, `sameSite: "lax"`, 5-day `maxAge`).
  - `Server/src/middleware/auth.validator.js` *(created)*: Added Zod v4 validation schemas for register and login.
  - `Server/src/middleware/requireAuth.js` *(created)*: Added session authentication guard middleware.
  - `Server/src/routes/auth.routes.js` *(created, empty placeholder)*

---

### [2026-12-01] — PostgreSQL Migrations & Express Startup (`Manual` — commit `137761d`)
- **Summary:** Created and applied the 5 core `dbmate` SQL migrations, wired PostgreSQL startup check in `server.js`, and configured Express app scaffold.
- **Files Changed:**
  - `Server/db/migrations/20261130222948_create_monitors_table.sql` *(created)*: Creates `users` table (`id`, `name`, `email`, `password_hash`, timestamps). *(Note: filename says `create_monitors_table`, kept unchanged because it is already recorded in `schema_migrations`.)*
  - `Server/db/migrations/20261130223740_create_session_table.sql` *(created)*: Creates `session` table + `IDX_session_expire` for `connect-pg-simple`.
  - `Server/db/migrations/20261130224354_create_monitors_table.sql` *(created)*: Creates `monitors` table + `idx_monitor_user_id` + `idx_monitor_active_last_checked`.
  - `Server/db/migrations/20261130230246_create_monitor_checks_table.sql` *(created)*: Creates `monitor_checks` (`BIGSERIAL`) + composite index `(monitor_id, checked_at DESC)`.
  - `Server/db/migrations/20261130230353_create_incidents_table.sql` *(created)*: Creates `incidents` table + partial unique index `idx_incidents_one_open_per_monitor` (`WHERE resolved_at IS NULL`).
  - `Server/db/migrations/20261129202456_create_monitors_table.sql` *(deleted empty placeholder)*
  - `Server/src/app.js` *(created)*: Base Express app with `GET /` health check.
  - `Server/server.js` *(modified)*: Added `startServer()` with `SELECT 1` DB check before `app.listen()`.
  - `Server/package.json`, `Server/package-lock.json` *(modified)*: Added `dbmate` scripts (`migrate:up`, `migrate:down`, `migrate:status`), `start`/`dev` scripts, `bcryptjs`, `connect-pg-simple`, `cors`, `express-session`, `zod`, `nodemon`.
  - `.vscode/settings.json` *(created)*

---

### [2026-11-30] — Core Tooling Setup (`Manual` — commit `be7262b`)
- **Summary:** Set up PostgreSQL pool, `dbmate` migration folder, root `.gitignore`, Tailwind CSS v4, and TanStack Query on the client.
- **Files Changed:**
  - `.gitignore` *(created)*: Ignores `.env` and `node_modules`.
  - `Server/db.js`, `Server/server.js`, `Server/package.json`, `Server/package-lock.json` *(created/modified)*: Added `pg`, `dotenv`, `express`.
  - `Client/package.json`, `Client/vite.config.js`, `Client/src/App.jsx`, `Client/src/App.css`, `Client/src/index.css` *(modified)*: Configured `@tailwindcss/vite` and `@tanstack/react-query`.

---

### [2026-11-30] — Initial Project Scaffold (`Manual` — commit `1d2882f`)
- **Summary:** Initialized `Client/` (Vite + React) and `Server/` (`package.json` with `"type": "module"`).
- **Files Changed:** Initial `Client/` template files and `Server/package.json`.

---

## 3. Audit Log Entry Template

```markdown
### [YYYY-MM-DD] — Short Title (`Manual` | `AI` | `Manual + AI`)
- **Summary:** Brief explanation of what changed and why.
- **Files Changed:**
  - `path/to/file` *(created | modified | deleted)*: Key change details.
- **Notes / Follow-ups:** Optional caveats or next steps.
```
