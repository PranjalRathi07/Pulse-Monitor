# PulseMonitor — Project Audit & Change Log

> **Purpose:** Tracks every architectural decision, database change, code edit, and bug fix across **PulseMonitor** so any developer joining the project can immediately understand what exists, why it was built that way, and what changed over time.

---

## 1. Project Snapshot

- **Goal:** Full-stack API Monitoring & Uptime Tracking Platform (track site/API availability, response latency, downtime incidents, and email alerts).
- **Frontend (`Client/`):** React 19, Vite 8, Tailwind CSS v4, TanStack Query v5.
- **Backend (`Server/`):** Node.js (ESM), Express 5, PostgreSQL (`pg`), `dbmate` migrations, `express-session` + `connect-pg-simple` (stateful auth), `bcryptjs`, `zod` v4, `cors`, `dotenv`.

### Current Folder & File Map
- `Server/server.js` — Server entry point; verifies PostgreSQL connectivity (`SELECT 1`) before starting HTTP listener on `PORT` (default `5000`).
- `Server/src/app.js` — Express app setup: CORS (`credentials: true`), JSON body parser, PostgreSQL-backed `express-session` (`pulse.sid`), mounts `/api/auth`.
- `Server/src/config/db.js` — Shared `pg.Pool` instance reading `DATABASE_URL` from `Server/.env`.
- `Server/src/middleware/auth.validator.js` — Zod v4 schemas (`registerSchema`, `loginSchema`) with email trimming/lowercasing.
- `Server/src/middleware/requireAuth.js` — Session guard checking `req.session?.userId`.
- `Server/src/routes/auth.routes.js` — Stateful auth endpoints (`POST /register`, `POST /login`, `POST /logout`, `GET /me`).
- `Server/db/migrations/` — `dbmate` SQL migrations for `users`, `session`, `monitors`, `monitor_checks`, and `incidents`.
- `Client/src/` — Initial React + Vite + Tailwind starter shell (UI not built yet).

### Current Implementation Status
- [x] **Step 1 — Database Schema & Migrations:** All 5 migrations applied to PostgreSQL.
- [ ] **Step 2 — Stateful Authentication:** Implemented and mounted; `/register` still needs one parameter array fix on line 39 of `Server/src/routes/auth.routes.js` (`[(name, email, passwordHash)]` → `[name, email, passwordHash]`) before full testing.
- [ ] **Step 3 — Monitors CRUD & Stats API:** Pending.
- [ ] **Step 4 — Background Uptime Worker & Email Alerts:** Pending.
- [ ] **Step 5 — React Dashboard UI:** Pending.

---

## 2. Change Log (Newest First)

### [2026-12-03] — Audit Log Created (`AI`)
- **Summary:** Created `AUDIT_LOG.md` at repository root to document project architecture, current status, and all historical + future changes.
- **Files Changed:**
  - `AUDIT_LOG.md` *(created)*

---

### [2026-12-03] — Auth Routes Implemented & Mounted (`Manual` — uncommitted in working tree)
- **Summary:** Implemented stateful auth endpoints (`/register`, `/login`, `/logout`, `/me`), mounted `/api/auth` in Express, and fixed `requireAuth.js` and `auth.validator.js`.
- **Files Changed:**
  - `Server/src/routes/auth.routes.js` *(modified)*: Added `POST /register`, `POST /login`, `POST /logout`, `GET /me` using `bcryptjs` (cost factor 12 with automatic per-user salt), `regenerateSession`, and `destroySession`.
  - `Server/src/app.js` *(modified)*: Imported and mounted `authRoutes` at `/api/auth` after session middleware.
- **Open Note:** `Server/src/routes/auth.routes.js` line 39 has `[(name, email, passwordHash)]` (comma expression inside array) instead of `[name, email, passwordHash]`; needs fixing before `/register` test.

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
