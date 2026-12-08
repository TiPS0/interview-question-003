# interview-question-003

A full-stack **Document Approval Management System** (`example.com`) for reviewing, approving, and rejecting document requests through a structured status workflow with audit reasons and transactional state enforcement.

## Key Features

- **Document Status Dashboard (`IT 03-1`):** Displays documents across three states — **Pending (`รออนุมัติ`)**, **Approved (`อนุมัติ`)**, and **Rejected (`ไม่อนุมัติ`)** — along with their stored decision reasons.
- **Batch Selection with State Guards:** Supports selecting individual or all `Pending` documents at once while locking `Approved` and `Rejected` rows from re-selection or duplicate decisions.
- **Approval & Rejection Modals (`IT 03-2` / `IT 03-3`):** Reusable confirmation dialog requiring a non-empty reason (`เหตุผล`) before submitting an **Approve (`อนุมัติ`)** or **Reject (`ไม่อนุมัติ`)** decision.
- **Transactional API Enforcement:** Backend validates all selected document IDs inside a PostgreSQL `SELECT ... FOR UPDATE` transaction, rejecting invalid or already-decided batches with `409 Conflict`.

## Tech Stack & Architecture

- **Frontend (`frontend/`):** Angular 22 (Standalone Components, Signals, `@if`/`@for`), Spartan UI (`@spartan-ng/brain` + Helm), Tailwind CSS v4, Vitest, and Nginx reverse proxy for production builds.
- **Backend (`backend/`):** Golang 1.23 `net/http` API server (`example.com/interview-question-003/backend`) layered across `cmd/server` and `internal/{config,database,model,repository,service,handler,middleware}` with `pgx/v5`.
- **Database:** PostgreSQL 16 with startup connection retry, automatic schema migration, and idempotent 10-row initial seed data.
- **Documentation (`docs/`):** Architecture blueprints, UI design specs, and interactive Context Knowledge Graph (`docs/context-knowledge.html`).

## Quick Start (Local Device)

### 1. Install Dependencies

```bash
npm run install:all
```

*(Installs root dev tooling and `frontend/` Angular dependencies. Requires Node.js v22+, Docker Desktop, and Go 1.23+ if running the backend natively.)*

### 2. Run Both Frontend & Backend in One Terminal

```bash
npm run dev
```

- Starts PostgreSQL in Docker, the Go API on `http://localhost:8080`, and the Angular dev server on `http://localhost:4200` (with `/api/*` proxied to `:8080`).

### 3. Run Backend in Docker + Frontend in Terminal (No Local Go Needed)

```bash
npm run dev:docker-back
```

- Runs PostgreSQL and the Go backend inside Docker (`http://localhost:8080`) while serving Angular locally on `http://localhost:4200`.

## Quick Start (Full Stack Docker)

Build and run PostgreSQL, Go API, and Angular (Nginx) in Docker Desktop:

```bash
docker compose up --build -d
```

- **Web App:** `http://localhost:4200`
- **Backend API:** `http://localhost:8080` (`GET /api/health`, `GET /api/documents`, `POST /api/documents/decision`)
- **Stop Stack:** `docker compose down`

For full prerequisites, environment variables, and testing commands, see [CONTRIBUTING.md](CONTRIBUTING.md).
