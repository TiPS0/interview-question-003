---
title: "Unit Testing Strategy (Zero-Port & Isolated Integration)"
status: "approved" # proposed | approved | rejected
date: "2026-12-08"
tags: ["grill", "testing", "vitest", "go-test", "architecture"]
related:
  - "docs/architecture/testing-strategy.md"
  - "docs/architecture/document-approval-architecture.md"
---

# Grill: Unit Testing Strategy

> **Audit Date:** 2026-12-08  
> **Auditor:** agent-grill v1.2.0  
> **Status:** ✅ Approved by User — Ready for Implementation (`/agent-plan` or explicit `implement`)

---

## 1. Concept Summary

The user asked whether to create a **new network port** for unit testing across the Angular 22 + Golang 1.23 monorepo.

- **Decision:** **Do NOT allocate a new network port for unit tests.**
- Both stacks already have zero-port in-process unit test runners:
  - **Frontend (`frontend/`):** `@angular/build:unit-test` powered by **Vitest 5** + `jsdom` + Angular `TestBed` + `HttpTestingController`.
  - **Backend (`backend/`):** `go test ./...` using `net/http/httptest` and interface-based repository mocks.
- We will fill all existing unit test coverage gaps, add optional PostgreSQL integration tests isolated via `document_approval_test` (using `-tags=integration` and `TEST_DATABASE_URL`), and add coverage reporting scripts (`go test -cover` and `ng test --coverage`).

---

## 2. Logic Audit & Interrogation (Devil's Advocate)

### 🔴 Risk 1: Allocating a Network Port for Unit Tests
**Problem:** Binding a port (e.g., `:8081` or `:4201`) for unit tests introduces port-collision flakes in CI/local terminals, slows execution with TCP socket setup/teardown, and couples unit tests to live process lifecycles.  
**Resolution:** Keep all unit tests strictly **in-process with zero network ports** (`httptest.NewRecorder()` in Go; `TestBed` + `HttpTestingController` in Angular). Reserve dedicated ports strictly for E2E/live smoke runs.

### 🔴 Risk 2: Mutating the Local Dev Database During Repository Tests
**Problem:** `backend/internal/repository/document_repo.go` (`SELECT ... FOR UPDATE`) and `backend/internal/database/postgres.go` (`MigrateAndSeed`) are currently untested. Running them against the default `document_approval` database would mutate or wipe local development rows.  
**Resolution:**
1. Unit-test pure helpers (e.g., `deduplicateIDs`) without any DB.
2. Gate real PostgreSQL repository/migration tests behind `//go:build integration` and require `TEST_DATABASE_URL` pointing to an isolated `document_approval_test` database, wrapping or truncating tables only inside that test DB.

### 🔴 Risk 3: Silent Gaps in Middleware, Config, and Frontend HealthService
**Problem:** Existing tests cover `handler`, `service`, `approval-page`, `decision-modal`, `document.service`, and `app`, but leave critical infrastructure paths unverified:
- `backend/internal/middleware/cors.go`: `OPTIONS` preflight `204 No Content` short-circuit and `Access-Control-*` headers.
- `backend/internal/middleware/logging.go`: `Recover` panic-to-`500` JSON response and `Logging` `statusRecorder` default `200` vs explicit `WriteHeader`.
- `backend/internal/config/config.go`: `PORT`, `ALLOWED_ORIGIN`, `DATABASE_URL` env overrides vs defaults.
- `frontend/src/app/services/health.service.ts`: `GET /api/health` request/response contract and error propagation.

### 🔴 Risk 4: Vitest Module-Level State Leaks & Explicit Imports
**Problem:** Vitest caches module graphs per worker; implicit globals or shared mutable singletons can leak state across `.spec.ts` files.  
**Resolution:** Keep all Angular state inside `TestBed`-managed injectables/signals, reset `HttpTestingController.verify()` in `afterEach`, and use explicit imports from `vitest` where needed.

---

## 3. Implementation Plan

1. **Backend Unit Tests (Zero Port, Zero DB):**
   - Add `backend/internal/middleware/cors_test.go` (preflight `OPTIONS` -> `204`, normal request passthrough + CORS headers).
   - Add `backend/internal/middleware/logging_test.go` (`Logging` status capture, `Recover` panic -> `500` JSON `internal_error`).
   - Add `backend/internal/config/config_test.go` (`Load()` defaults and `t.Setenv` overrides).
   - Add `backend/internal/repository/document_repo_unit_test.go` (`deduplicateIDs` ordering, duplicates, empty input).
2. **Backend PostgreSQL Integration Tests (Opt-in, Isolated DB):**
   - Add `backend/internal/repository/document_repo_integration_test.go` with `//go:build integration` testing `MigrateAndSeed`, `ListAll`, and `ApplyDecision` (`PENDING` -> `APPROVED`/`REJECTED`, `ErrNotFound`, `ErrInvalidState` `409` conflict, rollback on partial invalid batch) against `TEST_DATABASE_URL` (`document_approval_test`).
3. **Frontend Unit Tests (Zero Port, Vitest + TestBed):**
   - Add `frontend/src/app/services/health.service.spec.ts` (`GET /api/health` success + HTTP error propagation).
   - Audit and expand edge cases in `approval-page.component.spec.ts`, `decision-modal.component.spec.ts`, and `document.service.spec.ts` (e.g., API error banners, whitespace-only reason rejection, `409 Conflict` handling).
4. **Coverage & Test Scripts (`package.json`):**
   - Add `"test:back:cover": "cd backend && go vet ./... && go test -race -coverprofile=coverage.out ./... && go tool cover -func=coverage.out"`
   - Add `"test:back:integration": "cd backend && go test -tags=integration -v ./..."`
   - Add `"test:front:cover": "npm --prefix frontend test -- --watch=false --coverage"`
   - Add `"test:cover": "npm run test:back:cover && npm run test:front:cover"`
5. **Two-Layer Verification Gate:**
   - Layer 1: `pnpm run test:back`, `pnpm run test:front`, and `pnpm run test:cover` all pass with zero skipped/relaxed assertions.
   - Layer 2: Confirm `pnpm run dev` still boots cleanly on `:4200` and `:8080` with no port conflicts.
