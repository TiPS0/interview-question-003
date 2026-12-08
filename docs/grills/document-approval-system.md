---
title: "Document Approval System (IT 03-1 / IT 03-2 / IT 03-3)"
status: "approved"
date: "2026-12-08"
tags: ["grill", "architecture", "angular", "golang", "spartan-ng", "postgresql"]
related: ["architecture-document-approval-architecture", "design-document-approval-ui"]
---

# Grill: Document Approval System (T.C.C Test — No. 3)

> **Audit Date:** 2026-12-08  
> **Auditor:** agent-grill v1.2.0  
> **Status:** ✅ Approved — Ready for Implementation (HALTED)

---

## 1. Concept Summary

Build the full-stack **Document Approval System** specified in `No3.pdf` and the **Helius Technology - T.C.C Test** email using:

- **Frontend:** Angular 22 (Standalone Components, Signals, `spartan.ng` Brain + Helm UI, Tailwind CSS v4) under `frontend/`, serving `IT 03-1` directly at `/`.
- **Backend:** Golang (`net/http`, `cmd/server` + `internal/{config,database,handler,service,repository,middleware}`) under `backend/` using module path `example.com/interview-question-003/backend`.
- **Database:** PostgreSQL via `docker-compose.yml` with idempotent schema migration and 10-row mockup seed (`รายการที่ 1` – `รายการที่ 10`) on startup.
- **Submission Target:** GitLab repository `interview-question-003` with `example.com` naming conventions.

---

## 2. Logic Audit & Interrogation (Devil's Advocate)

### 🔴 Risk 1: State Machine & Re-Approval / Re-Rejection Loophole
- **Problem:** The PDF states that approved (`อนุมัติ`) items cannot be selected or approved again. Without an explicit rule for rejected (`ไม่อนุมัติ`) items and backend enforcement, a user or concurrent request could re-submit a decided row or manipulate disabled checkboxes via DevTools.
- **Resolution:**
  - **Immutable Terminal States:** Both `APPROVED` (`อนุมัติ`) and `REJECTED` (`ไม่อนุมัติ`) are locked. Only `PENDING` (`รออนุมัติ`) rows can be selected or transitioned.
  - **Backend Guard:** The Go service layer executes batch updates inside a **PostgreSQL transaction** (`BEGIN` ... `COMMIT`), locking target rows with `SELECT ... FOR UPDATE` and rejecting the entire batch with `409 Conflict` if any requested ID is missing or not in `PENDING` status.

### 🔴 Risk 2: "Select All" Checkbox Semantics with Mixed Statuses
- **Problem:** A naive "Select All" checkbox toggles all 10 rows—including disabled `อนุมัติ` / `ไม่อนุมัติ` rows—causing invalid IDs to be sent to the modal and API.
- **Resolution:**
  - `selectableDocuments` computed signal filters strictly to `status === 'PENDING'`.
  - Header checkbox `checked` and `indeterminate` states are computed **only** from `selectableDocuments`.
  - If `selectableDocuments().length === 0`, the header checkbox and both **อนุมัติ** / **ไม่อนุมัติ** action buttons are disabled.

### 🔴 Risk 3: Duplicated Modal Logic (Coding Smell)
- **Problem:** Evaluation criteria #2 explicitly penalizes coding smells and duplication. Creating two separate modal components for `IT 03-2` (Approve) and `IT 03-3` (Reject) duplicates backdrop, dialog bindings, form validation, loading state, and error handling.
- **Resolution:**
  - Implement a single reusable `DecisionModalComponent` parameterized by `mode: 'APPROVE' | 'REJECT'` (controls modal title `ยืนยันการอนุมัติ` vs `ยืนยันการไม่อนุมัติ`, confirm button label & color, and target status).
  - Enforce `reason.trim().length > 0` before enabling submission; show inline validation if blank/whitespace.

### 🔴 Risk 4: Go Module & `example.com` Naming Mismatch
- **Problem:** Current scaffold has `module interview-question-no3/backend` in `backend/go.mod`, whereas `No3.pdf` requires `example.com` package/website naming and repository `interview-question-003`.
- **Resolution:**
  - Update `backend/go.mod` to `module example.com/interview-question-003/backend` and update all internal imports accordingly.
  - Update website/API service metadata (`example.com` branding in navbar/footer and `/api/health` service name).

### 🔴 Risk 5: `spartan.ng` + Tailwind CSS v4 + Angular 22 Integration
- **Problem:** `frontend/` currently uses SCSS (`styles.scss`) without Tailwind CSS v4 or `@spartan-ng/cli`. Adding Tailwind v4 into `.scss` or missing `@layer` order breaks Spartan Helm styles and CDK overlay animations.
- **Resolution:**
  - Install `tailwindcss`, `@tailwindcss/postcss`, `postcss`, `@spartan-ng/cli`, `@spartan-ng/brain`, and `@angular/cdk`.
  - Configure `.postcssrc.json` for `@tailwindcss/postcss` and convert/configure global styles (`src/styles.css` or `angular.json` styles) with exact Tailwind v4 `@layer theme, base, components, utilities;` + `@import "@spartan-ng/brain/hlm-tailwind-preset.css";`.
  - Generate only the needed Spartan Helm components (`button`, `checkbox`, `dialog`, `table`, `textarea`, `badge`) into `frontend/src/app/shared/ui/`.

### 🔴 Risk 6: PostgreSQL Startup Race & Missing Local Go Toolchain
- **Problem:** When running `docker compose up` or starting `go run ./cmd/server` right after Postgres starts, the DB may not accept connections for 1–3 seconds, crashing the Go server. Also, `go` is not yet installed in the local shell environment.
- **Resolution:**
  - Add a bounded connection retry loop (e.g., 10 attempts with 1s backoff) on Go startup before running SQL migrations and idempotent seeding (`INSERT ... ON CONFLICT DO NOTHING` / count check).
  - Document `brew install go` and `docker compose up -d` clearly in `CONTRIBUTING.md` / `README.md`.

---

## 3. Wireframe-to-Angular 1-to-1 Component Tree & Cleanup

### Legacy Files to DELETE / Replace
- **DELETE** `frontend/src/app/pages/landing/` (`landing.component.ts`, `landing.component.html`, `landing.component.scss`) — cleanly replaced by `ApprovalPageComponent` at `/` (no defensive wrapping).

### Target Component Tree (`frontend/src/app/`)
```text
App (app.ts -> <router-outlet />)
└── ApprovalPageComponent (pages/approval/approval-page.component.ts) [route: '/']
    ├── Header Bar ("IT 03-1" title + example.com subtitle + API status pill)
    ├── Action Toolbar
    │   ├── Button [hlmBtn] ("อนุมัติ" - green, disabled when selectedCount === 0)
    │   └── Button [hlmBtn] ("ไม่อนุมัติ" - red, disabled when selectedCount === 0)
    ├── Document Table (spartan table + brn-checkbox / hlm-checkbox)
    │   ├── Header Row: [Select-All Checkbox] | รายการ | เหตุผล | สถานะเอกสาร
    │   └── Body Rows (@for doc of documents(); track doc.id)
    │       ├── Checkbox (disabled if status !== 'PENDING')
    │       ├── Title (รายการที่ N)
    │       ├── Reason (เหตุผล or "-")
    │       └── Status Badge (รออนุมัติ / อนุมัติ / ไม่อนุมัติ)
    └── DecisionModalComponent (components/decision-modal/decision-modal.component.ts)
        ├── spartan hlm-dialog / brn-dialog-content
        ├── Header ("ยืนยันการอนุมัติ" | "ยืนยันการไม่อนุมัติ")
        ├── Selected count summary + Textarea ("เหตุผล :") with trim validation
        └── Footer: Confirm Button ("อนุมัติ" / "ไม่อนุมัติ") + Cancel Button ("ยกเลิก")
```

---

## 4. Two-Layer Verification Strategy

1. **Layer 1 — Static & Unit Verification:**
   - Frontend: `cd frontend && npm run build && npx ng test --watch=false`
   - Backend: `cd backend && go vet ./... && go test -v ./...`
2. **Layer 2 — Runtime Smoke Verification:**
   - Start PostgreSQL via `docker compose up -d db`.
   - Start Go API via `cd backend && go run ./cmd/server` and verify `GET /api/health` and `GET /api/documents` return 10 seeded rows.
   - Start Angular via `cd frontend && npm start`, open `http://localhost:4200` in browser, verify zero console errors, verify `อนุมัติ`/`ไม่อนุมัติ` rows are unselectable, approve a `รออนุมัติ` row via `IT 03-2`, reject another via `IT 03-3`, and reload to confirm PostgreSQL persistence.

---

## 5. Implementation Plan

1. **Infrastructure & Config:** Add root `docker-compose.yml` (PostgreSQL 16) + `.env.example`; update `backend/go.mod` to `example.com/interview-question-003/backend`.
2. **Backend (Go):** Add `pgx/v5` (or `database/sql` + `pgx/v5/stdlib`), SQL schema + idempotent 10-row seeder in `internal/database/`, `DocumentRepository`, `DocumentService` (transactional validation), `DocumentHandler` (`GET /api/documents`, `POST /api/documents/decision`), and unit tests.
3. **Frontend (Angular + Spartan UI):** Install Tailwind CSS v4 + `@spartan-ng/cli` + `@spartan-ng/brain` + `@angular/cdk`, initialize Spartan UI theme and generate `button`, `checkbox`, `dialog`, `table`, `badge` components.
4. **Frontend Feature:** Remove starter `LandingComponent`, implement `DocumentService`, `ApprovalPageComponent` (`IT 03-1`), and reusable `DecisionModalComponent` (`IT 03-2` / `IT 03-3`), plus Vitest unit tests.
5. **Verification & Docs:** Run Layer 1 and Layer 2 checks, update `README.md` / `CONTRIBUTING.md`, and sync `docs/`.
