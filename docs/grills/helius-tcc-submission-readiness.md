---
title: "Helius T.C.C Test Submission Readiness & Remediation"
status: "approved"
date: "2026-12-08"
tags: ["grill", "architecture", "submission", "gitlab", "docker"]
related:
  - "docs/architecture/document-approval-architecture.md"
  - "docs/architecture/deployment-and-submission.md"
  - "docs/design/document-approval-ui.md"
---

# Grill: Helius T.C.C Test Submission Readiness & Remediation

> **Audit Date:** 2026-12-08  
> **Auditor:** agent-grill v1.2.0  
> **Status:** ✅ Validated & Ready for Implementation Plan

---

## 1. Concept Summary

Prepare `interview-question-003` for submission to **Helius Technology / ThaiBev (T.C.C Test)** per the email specification and `No3.pdf`, ensuring:
1. Full compliance with `No3.pdf` (`interview-question-003` on `gitlab.com/TiPS0`, `example.com` package naming while keeping `DocFlow` UI branding, latest Go `1.27`, `IT 03-1` / `IT 03-2` / `IT-03-3` labels).
2. Zero runtime surprises for evaluators on older local Node versions (such as `v22.20.0`) by enforcing `.nvmrc` + `engines` + pinned `node:24-alpine` in Docker Compose.
3. Elimination of backend/frontend coding smells and silent failure modes ahead of evaluation under the 3 grading criteria (**Logic & Code Analysis**, **Code Structure & Coding Smells**, **Program Completeness**).
4. Clean GitLab push and one-command Docker Compose evaluation workflow for the lead team.

---

## 2. Logic Audit & Interrogation (Devil's Advocate)

### 🔴 Risk 1: Node `v22.20.0` Fails to Run Frontend Locally
- **Problem:** `frontend/package.json` uses `@angular/cli: ^22.3.0`, whose `engines.node` requires `^22.22.3 || ^24.15.0 || >=26.0.0` (verified against `frontend/node_modules/@angular/cli/package.json` and Angular 22 docs). Devices running Node `v22.20.0` fail to run `ng serve` / `ng build`. Furthermore, `frontend/Dockerfile` uses `FROM node:22-alpine AS builder` without a minor version pin, and there is no `.nvmrc` or `engines` field in `package.json`.
- **Decision (User Confirmed):** Keep Angular 22 (do not downgrade). Add `.nvmrc` (`24.15.0`), add `"engines"` to root `package.json` and `frontend/package.json`, pin `frontend/Dockerfile` to `node:24-alpine`, and document `docker compose up --build` as the primary zero-setup path for reviewers.

### 🔴 Risk 2: Go Version Pinned Below Latest (`1.23` vs `1.27.4`)
- **Problem:** The Helius email specifies **Golang (latest version)**. Local toolchain is `go1.27.4` (current latest stable release), but `backend/go.mod` and `backend/Dockerfile` pin `go 1.23` / `golang:1.23-alpine`.
- **Resolution:** Update `backend/go.mod` to `go 1.27` and `backend/Dockerfile` to `FROM golang:1.27-alpine AS builder`.

### 🔴 Risk 3: `example.com` Package Naming vs UI Branding
- **Problem:** `No3.pdf` requires package/website naming as if working at `example.com`. `backend/go.mod` already uses `module example.com/interview-question-003/backend`, but `package.json` (`document-approval-system`) and `frontend/package.json` (`frontend`) do not.
- **Decision (User Confirmed):** Update technical package names (`@example/interview-question-003` in root `package.json`, `@example/frontend` in `frontend/package.json`, keeping `example.com/interview-question-003/backend` in `backend/go.mod`) while keeping `DocFlow` branding in the UI.

### 🔴 Risk 4: Backend Silent & Semantic Bugs
- **Problem:**
  1. `backend/internal/handler/document_handler.go`: `repository.ErrNotFound` is mapped to `409 Conflict` instead of `404 Not Found`.
  2. `backend/internal/handler/health_handler.go`: `GET /api/health` returns static `"ok"` without pinging PostgreSQL, so Docker `healthcheck` or reviewers cannot tell if the DB connection is broken.
  3. `backend/cmd/server/main.go`: `http.Server` sets `ReadHeaderTimeout: 5 * time.Second` but omits `ReadTimeout`, `WriteTimeout`, and `IdleTimeout`.
- **Resolution:** Map `ErrNotFound` → `404`, inject a DB pinger into `HealthHandler` (returning `503 Service Unavailable` when DB is unreachable), and set explicit `ReadTimeout` (10s), `WriteTimeout` (15s), and `IdleTimeout` (60s).

### 🔴 Risk 5: Frontend Coding Smells, Bundle Budget & Spec Labels
- **Problem:**
  1. `decision-modal.component.ts`: `<textarea>` lacks `(blur)="onReasonBlur()"` (or setting `touched`), so `showValidationError()` never activates during normal user interaction.
  2. `approval-page.component.ts`: HTTP `.subscribe(...)` calls omit `takeUntilDestroyed(this.destroyRef)` despite `DestroyRef` already being injected.
  3. Type-safety smell: `$any($event.target).value` in `approval-page.component.html` and `decision-modal.component.ts`.
  4. Unused leftovers: `title = signal('frontend')` in `app.ts` and empty `app.scss`.
  5. `ng build` warns that initial bundle `531.41 kB` exceeds `500.00 kB` budget (`+31.41 kB`) due to eager import in `app.routes.ts`.
  6. Spec labels: `IT 03-1` code is missing from the main screen header, and `IT 03-3` is rendered with a space instead of `IT-03-3`.
- **Resolution:** Fix all 6 items cleanly (lazy-load `ApprovalPageComponent` via `loadComponent` in `app.routes.ts`, add `(blur)` handler, use `takeUntilDestroyed`, replace `$any(...)` with typed helpers, remove dead `title`/`app.scss`, and add `IT 03-1` / `IT-03-3` labels).

### 🔴 Risk 6: GitLab Push & Lead-Team Sharing Workflow
- **Problem:** `git remote -v` only has `origin` pointing to GitHub (`github.com/TiPS0/interview-question-003.git`), whereas `No3.pdf` requires GitLab.com (`https://gitlab.com/TiPS0/interview-question-003`).
- **Decision (User Confirmed):** Add `gitlab` remote (`https://gitlab.com/TiPS0/interview-question-003.git`), set repository visibility to **Public** on GitLab.com, remove duplicate root lockfile (`pnpm-lock.yaml` if using `npm`), sync `README.md` / `CONTRIBUTING.md` (50 seeded rows, Node `>=22.22.3` / Docker Compose quickstart), and share the GitLab URL + test instructions with the recruiter/lead team.

---

## 3. Implementation Plan

### Step 1: Environment, Package Naming & Dockerfiles
1. Create `.nvmrc` at repo root with `24.15.0`.
2. Update `package.json`: set `"name": "@example/interview-question-003"` and `"engines": { "node": "^22.22.3 || ^24.15.0 || >=26.0.0" }`.
3. Update `frontend/package.json`: set `"name": "@example/frontend"` and `"engines": { "node": "^22.22.3 || ^24.15.0 || >=26.0.0" }`.
4. Update `frontend/Dockerfile`: change `FROM node:22-alpine AS builder` → `FROM node:24-alpine AS builder`.
5. Update `backend/go.mod` (`go 1.27`) and `backend/Dockerfile` (`FROM golang:1.27-alpine AS builder`).
6. Remove unused `pnpm-lock.yaml` (since `packageManager` and scripts use `npm`).

### Step 2: Backend Fixes (`backend/`)
1. `backend/internal/handler/document_handler.go`: map `repository.ErrNotFound` to `http.StatusNotFound` (`404`).
2. `backend/internal/handler/health_handler.go` & `main.go`: add DB `Ping(ctx)` check to `GET /api/health` (return `200` when healthy, `503` when DB is down).
3. `backend/cmd/server/main.go`: configure `ReadTimeout`, `WriteTimeout`, and `IdleTimeout` on `http.Server`.
4. Add/update unit tests for `404 Not Found` and `HealthHandler` (`200` / `503`).

### Step 3: Frontend Fixes (`frontend/`)
1. `frontend/src/app/app.routes.ts`: lazy-load `ApprovalPageComponent` via `loadComponent` to eliminate the `531.41 kB` bundle budget warning.
2. `frontend/src/app/app.ts` & `app.scss`: remove unused `title = signal('frontend')` and empty `app.scss`.
3. `frontend/src/app/pages/approval/approval-page.component.ts` & `.html`:
   - Add `takeUntilDestroyed(this.destroyRef)` to all `.subscribe(...)` calls.
   - Replace `$any($event.target).value` with typed event helper.
   - Display `IT 03-1` badge/label in the page header.
4. `frontend/src/app/components/decision-modal/decision-modal.component.ts`:
   - Add `(blur)` handler on `<textarea>` so `touched` updates and `showValidationError()` works interactively.
   - Replace `$any($event.target).value` with typed helper.
   - Use `IT-03-3` for the reject modal code.
5. Update/add frontend unit tests for blur validation and screen codes.

### Step 4: Docs & GitLab Delivery
1. Update `README.md` and `CONTRIBUTING.md`:
   - Update seeded row count from `10` to `50`.
   - Add minimum Node.js version note (`>=22.22.3` or `24.15.0+`) and `docker compose up --build` quickstart for reviewers.
   - Document GitLab submission URL (`https://gitlab.com/TiPS0/interview-question-003`).
2. Verify Two-Layer Verification:
   - **Layer 1 (Static & Unit):** `cd backend && go vet ./... && go test -race ./...` and `npm run test:front` (`ng build` with zero budget warnings + `ng test --watch=false`).
   - **Layer 2 (Runtime Smoke):** `docker compose up --build -d`, verify `GET /api/health` returns DB-backed `200`, open `http://localhost:4200` (or `http://localhost:80` in Docker) and verify `IT 03-1`, `IT 03-2`, `IT-03-3` end-to-end.
3. Push to GitLab:
   - `git remote add gitlab https://gitlab.com/TiPS0/interview-question-003.git`
   - `git push -u gitlab main`
   - Confirm repository visibility is **Public** on `https://gitlab.com/TiPS0/interview-question-003`.
