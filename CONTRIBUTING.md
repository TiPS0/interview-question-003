# Contributing Guide

Thank you for contributing to this project. This guide covers environment setup, local and Docker development workflows, testing, and coding conventions.

- **Repository (GitLab):** `https://gitlab.com/TiPS0/interview-question-003`

## Prerequisites

- **Node.js** (`>=22.22.3` or `24.15.0+`; `.nvmrc` pins `24.15.0` — note that `v22.20.0` is unsupported by Angular 22) and **npm**
- **Docker Desktop** (for PostgreSQL and containerized runs)
- **Go** (v1.23 or newer) — required only when running the backend directly on your host machine:
  - macOS (Homebrew): `brew install go`
  - Verify: `go version`

## Project Layout

```text
.
├── frontend/          # Angular 22 + Spartan UI + Tailwind CSS v4 (PWA, Vitest, Nginx)
├── backend/           # Golang 1.23 net/http API server (cmd/server, internal/)
├── scripts/           # Local production preview server with /api proxy
├── docs/              # Architecture blueprints, UI specs, and knowledge graph
├── .agents/rules/     # Project-wide coding and architecture rules
├── docker-compose.yml # PostgreSQL 16 + Go backend + Angular Nginx frontend
├── package.json       # Root workspace scripts (dev, preview, dev:docker-back, test)
├── Makefile           # Convenience targets wrapping npm/docker commands
└── .env.example       # Environment variable template
```

## Environment Variables

Default values work out of the box for local development and Docker Compose. To customize locally, copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `8080` | Go API HTTP port |
| `ALLOWED_ORIGIN` | `http://localhost:4200` | CORS allowed origin |
| `POSTGRES_USER` | `appuser` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `apppassword` | PostgreSQL password |
| `POSTGRES_DB` | `document_approval` | PostgreSQL database name |
| `DATABASE_URL` | `postgres://appuser:apppassword@localhost:5432/document_approval?sslmode=disable` | Go backend connection string |

## Development Workflows

### 1. Run Both Frontend & Backend in One Terminal (Dev Mode)

Requires **Go**, **Node.js**, and a running **PostgreSQL** instance (e.g., `docker compose up -d db`).

```bash
npm run install:all
npm run dev
```

- Runs the Go API (`go run ./cmd/server`) on `http://localhost:8080`.
- Runs the Angular dev server (`ng serve`) on `http://localhost:4200` with `/api/*` proxied to `:8080` via [frontend/proxy.conf.json](frontend/proxy.conf.json) (Service Worker disabled for fast HMR).

### 2. Run Production Preview Locally (Offline PWA App Shell)

```bash
npm run preview
```

- Runs the Go API (`:8080`) and `npm run preview:front` (builds the Angular production bundle with `ngsw-worker.js` and serves it via [scripts/preview-server.mjs](scripts/preview-server.mjs) on `http://localhost:4200`).
- Useful for verifying the YouTube-style offline App Shell behavior locally without Docker.

### 3. Run Backend in Docker + Frontend in Terminal (Hybrid)

Ideal if you do not have Go installed locally or only want to work on the Angular UI:

```bash
npm run install:all
npm run dev:docker-back
```

- Builds and starts `db` + `backend` containers in Docker (`http://localhost:8080`).
- Runs the Angular dev server locally on `http://localhost:4200` with live reload.

### 4. Run the Full Stack in Docker (Zero-Setup Reviewer Path)

Runs PostgreSQL, Go API, and Angular (via Nginx) completely inside containers without requiring local Go or Node.js:

```bash
docker compose up --build # or detached: npm run docker:up / docker compose up --build -d
```

- App UI: `http://localhost:4200`
- Backend API: `http://localhost:8080`
- Stop containers: `npm run docker:down` (or `docker compose down`)

> **Note:** On startup, the Go server automatically retries the database connection, runs `CREATE TABLE IF NOT EXISTS documents`, and seeds 50 initial mockup records if the table is empty.

## Running Tests & Builds

From the repository root:

```bash
npm test                  # Runs backend Go vet/tests + frontend build & Vitest
npm run test:back         # Runs go vet ./... and go test -v ./...
npm run test:back:cover   # Runs Go tests with -race and prints coverage summary
npm run test:back:integration # Runs Go integration tests against PostgreSQL
npm run test:front        # Runs ng build and ng test --watch=false
npm run test:front:cover  # Runs Vitest with coverage report
npm run test:cover        # Runs both backend and frontend coverage suites
```

If Go is installed locally, you can also run directly inside `backend/`:

```bash
cd backend && go vet ./... && go test -v ./...
```

## Coding & Architecture Conventions

- **Frontend (`frontend/`):**
  - Use Angular standalone components, Signals (`signal`, `computed`), and modern control flow (`@if`, `@for`, `@switch`).
  - Use `@spartan-ng/brain` + Helm UI components under `frontend/src/app/shared/ui/` with Tailwind CSS v4.
  - Route all backend requests through `/api/*` in dedicated services (never hardcode `http://localhost:8080`).
  - Use `kebab-case` filenames (e.g., `approval-page.component.ts`, `document.service.ts`).
- **Backend (`backend/`):**
  - Keep `cmd/server/main.go` thin; place config, database, models, repositories, services, handlers, and middleware under `internal/`.
  - Enforce status transitions transactionally (`SELECT ... FOR UPDATE`) and handle all errors explicitly.
  - Use `snake_case` filenames (e.g., `document_handler.go`).
- **Documentation (`docs/`):**
  - After updating docs, rebuild the Context Knowledge Graph:
    ```bash
    python3 .agents/skills/setup-docs-structure/resources/build-knowledge-graph.py
    ```

## Pull Request Checklist

1. Create a feature branch from `main`.
2. Ensure all tests and builds pass (`npm test`).
3. Verify the full Docker stack boots cleanly (`npm run docker:up`).
4. Do not commit `.env`, `node_modules/`, `frontend/dist/`, `.angular/`, or compiled binaries.
5. Update `docs/` if you change API contracts, DB schema, or UI architecture.
