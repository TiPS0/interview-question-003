# interview-question-003

A full-stack **Document Approval Management System** (`example.com`) for reviewing, approving, and rejecting document requests through a structured status workflow with audit reasons and transactional state enforcement.

- **Repository (GitLab):** `https://gitlab.com/TiPS0/interview-question-003`

## Key Features

- **Document Status Dashboard (`IT 03-1`):** Displays documents across three states — **Pending (`รออนุมัติ`)**, **Approved (`อนุมัติ`)**, and **Rejected (`ไม่อนุมัติ`)** — with status filter pills, live counts, search, and pagination.
- **Batch Selection with State Guards:** Supports selecting individual or all `Pending` documents on the current page while locking `Approved` and `Rejected` rows from re-selection or duplicate decisions.
- **Approval & Rejection Modals (`IT 03-2` / `IT 03-3`):** Reusable confirmation dialog requiring a non-empty reason (`เหตุผล`) before submitting an **Approve (`อนุมัติ`)** or **Reject (`ไม่อนุมัติ`)** decision.
- **Transactional API Enforcement:** Backend validates all selected document IDs inside a PostgreSQL `SELECT ... FOR UPDATE` transaction, rejecting invalid or already-decided batches with `409 Conflict`.
- **Offline PWA App Shell:** Production and preview builds register `@angular/service-worker` (`ngsw-worker.js`) to cache the static layout shell while keeping `/api/*` network-only, so refreshing when the server is down renders the layout with cleared data and an offline API status badge (`ไม่สามารถเชื่อมต่อ API`).

## Tech Stack & Architecture

- **Frontend (`frontend/`):** Angular 22 (Standalone Components, Signals, `@if`/`@for`), Spartan UI (`@spartan-ng/brain` + Helm), Tailwind CSS v4, Vitest, and Nginx reverse proxy for production builds.
- **Backend (`backend/`):** Golang 1.23 `net/http` API server (`example.com/interview-question-003/backend`) layered across `cmd/server` and `internal/{config,database,model,repository,service,handler,middleware}` with `pgx/v5`.
- **Database:** PostgreSQL 16 with startup connection retry, automatic schema migration, and idempotent 50-row initial seed data.
- **Documentation (`docs/`):** Architecture blueprints, UI design specs, and interactive Context Knowledge Graph (`docs/context-knowledge.html`).

## Quick Start (Zero-Setup Reviewer Path: Full Stack Docker)

The recommended zero-setup path for reviewers (no local Go or Node.js installation required) is Docker Compose. Build and run PostgreSQL, Go API, and Angular (Nginx) in Docker Desktop:

```bash
docker compose up --build
```

*(Add `-d` to run in detached mode: `docker compose up --build -d`.)*

- **Web App:** `http://localhost:4200`
- **Backend API:** `http://localhost:8080` (`GET /api/health`, `GET /api/documents`, `POST /api/documents/decision`)
- **Stop Stack:** `docker compose down`

## Quick Start (Local Device)

### 1. Install Dependencies

```bash
npm run install:all
```

*(Installs root dev tooling and `frontend/` Angular dependencies. Requires **Node.js `>=22.22.3` or `24.15.0+`** — see `.nvmrc` (`24.15.0`); note that `v22.20.0` is unsupported by Angular 22 — along with Docker Desktop, and Go 1.23+ if running the backend natively.)*

### 2. Run Both Frontend & Backend in One Terminal (Dev Mode)

```bash
npm run dev
```

- Starts the Go API on `http://localhost:8080` and the Angular dev server (`ng serve` with HMR) on `http://localhost:4200` (with `/api/*` proxied to `:8080`). Requires PostgreSQL running (e.g., via `docker compose up -d db`).

### 3. Run Production Preview with Offline PWA App Shell

```bash
npm run preview
```

- Builds the Angular production bundle (`ngsw-worker.js` enabled) and serves it via [scripts/preview-server.mjs](scripts/preview-server.mjs) on `http://localhost:4200` alongside the Go API on `:8080`.
- Use `npm run preview:front` to build and serve only the frontend preview server.

### 4. Run Backend in Docker + Frontend in Terminal (No Local Go Needed)

```bash
npm run dev:docker-back
```

- Runs PostgreSQL and the Go backend inside Docker (`http://localhost:8080`) while serving Angular locally on `http://localhost:4200`.

For full prerequisites, environment variables, and testing commands, see [CONTRIBUTING.md](CONTRIBUTING.md).
