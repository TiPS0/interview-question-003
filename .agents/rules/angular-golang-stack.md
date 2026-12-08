---
description: Architectural standards and coding conventions for the Angular frontend and Golang backend monorepo.
globs: frontend/**, backend/**, *.ts, *.html, *.scss, *.go
trigger: always_on
version: 1.0.0
updated_at: 2026-12-08
---

# Angular + Golang Stack Rules

**Purpose:** Enforce clean monorepo boundaries, modern Angular standalone patterns, and idiomatic Golang backend structure across `frontend/` and `backend/`.

## Strict Anti-Patterns (NEVER DO THIS)

- **NEVER** use legacy Angular `NgModule`s; all components, directives, and pipes must be standalone.
- **NEVER** hardcode backend URLs (e.g., `http://localhost:8080`) inside Angular components; always route API calls through environment config or the dev proxy (`/api/*`) inside dedicated services.
- **NEVER** put business logic or direct HTTP/database calls inside Angular component templates or Go `main.go`.
- **NEVER** ignore errors in Go (`_ = fn()` for fallible operations) or swallow HTTP error states in Angular services.
- **NEVER** commit `node_modules/`, `dist/`, `.angular/`, or compiled Go binaries.

## Required Patterns (ALWAYS DO THIS)

- **ALWAYS** keep frontend code under `frontend/` (Angular) and backend code under `backend/` (Go).
- **ALWAYS** use Angular standalone components, Signals (`signal`, `computed`), and modern control flow (`@if`, `@for`, `@switch`).
- **ALWAYS** organize Go backend code with `cmd/server/main.go` as the thin entrypoint and `internal/` packages (`handler`, `service`, `middleware`, `config`) for application logic.
- **ALWAYS** expose Go API routes under the `/api` prefix (e.g., `GET /api/health`) and return structured JSON responses with proper `Content-Type: application/json` headers and HTTP status codes.
- **ALWAYS** use `kebab-case` for Angular files (e.g., `landing.component.ts`, `health.service.ts`) and `snake_case` for Go files (e.g., `health_handler.go`).

## Example

**BAD:**
```ts
// Hardcoded URL directly inside a component
fetch('http://localhost:8080/health').then(r => r.json());
```

**GOOD:**
```ts
// Dedicated Angular service calling proxied /api endpoint
@Injectable({ providedIn: 'root' })
export class HealthService {
  private readonly http = inject(HttpClient);
  getHealth() {
    return this.http.get<HealthResponse>('/api/health');
  }
}
```
