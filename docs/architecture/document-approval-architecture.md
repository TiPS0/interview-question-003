---
title: "Document Approval Architecture"
status: "active"
date: "2026-12-08"
tags: ["architecture", "golang", "postgresql", "api"]
related: ["grill-document-approval-system", "design-document-approval-ui"]
---

# Architecture: Document Approval System

> **AI Agent Instructions:** This is a "living document" defining the backend layering, database schema, and API contracts for `interview-question-003`. Follow these rules strictly during implementation and future updates.

## 1. Overview

The system implements a Document Approval workflow (`IT 03-1`, `IT 03-2`, `IT 03-3`) using an Angular frontend (`frontend/`) and a Golang HTTP API (`backend/`) backed by PostgreSQL.

- **Module Path:** `example.com/interview-question-003/backend`
- **Database:** PostgreSQL 16 (via `docker-compose.yml`), configured via `DATABASE_URL`.

## 2. Database Schema

Table: `documents`

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` | `PRIMARY KEY` | Auto-increment document ID |
| `title` | `VARCHAR(255)` | `NOT NULL` | Display name (e.g., `รายการที่ 1`) |
| `reason` | `TEXT` | `NOT NULL DEFAULT ''` | Approval or rejection reason |
| `status` | `VARCHAR(20)` | `NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED'))` | Workflow state |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Last decision timestamp |

### Seed Data (Idempotent)
On startup, if `documents` is empty, insert 10 mockup rows (`รายการที่ 1` – `รายการที่ 10`) matching the wireframe mix of `PENDING` (`รออนุมัติ`), `APPROVED` (`อนุมัติ`), and `REJECTED` (`ไม่อนุมัติ`).

## 3. API Contracts

### `GET /api/documents`
Returns all documents ordered by `id ASC`.

- **200 OK:**
```json
{
  "documents": [
    {
      "id": 1,
      "title": "รายการที่ 1",
      "reason": "",
      "status": "PENDING",
      "updatedAt": "2026-12-08T10:00:00Z"
    }
  ]
}
```

### `POST /api/documents/decision`
Atomically approves or rejects one or more `PENDING` documents.

- **Request Body:**
```json
{
  "ids": [1, 4],
  "action": "APPROVE",
  "reason": "เอกสารครบถ้วน ถูกต้อง"
}
```
  - `action`: `"APPROVE"` | `"REJECT"`
  - `reason`: required non-empty string (after trimming whitespace)
  - `ids`: non-empty integer array

- **Validation & Transaction Rules:**
  - `400 Bad Request` if `ids` is empty, `action` is invalid, or `reason` is blank.
  - Inside a DB transaction (`SELECT ... FOR UPDATE`), verify all `ids` exist and have `status = 'PENDING'`.
  - `409 Conflict` if any document is already `APPROVED` or `REJECTED` (no partial updates).
  - **200 OK:** returns the updated documents list or updated count.

## 4. Go Package Structure

```text
backend/
├── cmd/server/main.go               # Thin entrypoint: config, DB connect, routes, graceful shutdown
├── internal/
│   ├── config/config.go             # PORT, ALLOWED_ORIGIN, DATABASE_URL
│   ├── database/postgres.go         # Connection retry, schema migration, idempotent seed
│   ├── middleware/cors.go           # CORS headers
│   ├── model/document.go            # Document struct & status/action enums
│   ├── repository/document_repo.go  # SQL queries & transactional batch update
│   ├── service/document_service.go  # Business rules & state transition validation
│   └── handler/
│       ├── health_handler.go        # GET /api/health
│       └── document_handler.go      # GET /api/documents, POST /api/documents/decision
└── go.mod                           # module example.com/interview-question-003/backend
```
