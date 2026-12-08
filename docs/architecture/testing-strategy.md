---
title: "Testing Strategy"
status: "approved"
date: "2026-12-08"
tags: ["architecture", "testing", "vitest", "go-test"]
---

# Testing Architecture & Strategy

## Core Principle: Zero-Port In-Process Unit Tests

Unit tests in this repository **do not bind network ports** (`:8080`, `:4200`, or any test port).

- **Backend (`backend/`):** Uses standard `go test ./...` with `net/http/httptest` (`httptest.NewRecorder()`) and interface mocks (`repository.DocumentRepository`).
- **Frontend (`frontend/`):** Uses Angular's `@angular/build:unit-test` builder with **Vitest 5**, `jsdom`, `TestBed`, and `HttpTestingController`.

## Test Layers & Isolation

| Layer | Scope | Network Port | Database | Command |
|-------|-------|--------------|----------|---------|
| **Backend Unit** | `config`, `middleware`, `handler`, `service`, pure `repository` helpers | None | None (mocks) | `pnpm run test:back` |
| **Backend Integration** | `database.MigrateAndSeed`, `PostgresDocumentRepository` (`SELECT ... FOR UPDATE`) | None (client only) | Isolated `document_approval_test` via `TEST_DATABASE_URL` | `pnpm run test:back:integration` |
| **Frontend Unit** | `services`, `components`, `pages` | None | None (`HttpTestingController`) | `pnpm run test:front` |
| **Coverage** | Backend `-race -coverprofile` + Frontend `--coverage` | None | None | `pnpm run test:cover` |

## Database Isolation Rule

Integration tests (`//go:build integration`) **must never** target the local development database (`document_approval`). They require `TEST_DATABASE_URL` pointing to `document_approval_test` and skip/fail fast if unset.
