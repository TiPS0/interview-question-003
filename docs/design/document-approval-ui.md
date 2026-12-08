---
title: "Document Approval UI (Spartan + Tailwind v4)"
status: "active"
date: "2026-12-08"
tags: ["design", "ui", "angular", "spartan-ng", "tailwind"]
related: ["grill-document-approval-system", "architecture-document-approval-architecture"]
---

# Design: Document Approval UI

> **AI Agent Instructions:** This is a "living document" detailing the UI structure, Spartan UI components, and UX rules for screens `IT 03-1`, `IT 03-2`, and `IT 03-3`.

## 1. Visual Architecture (`spartan.ng` + Tailwind CSS v4)

- **Component Library:** `@spartan-ng/brain` + Helm UI components generated via `@spartan-ng/cli` into `frontend/src/app/shared/ui/`.
- **Styling:** Tailwind CSS v4 with `@spartan-ng/brain/hlm-tailwind-preset.css` and semantic design tokens.
- **Primary Route (`/`):** Opens directly on `IT 03-1` (`ApprovalPageComponent`).

## 2. Screen & Component Breakdown

### Screen `IT 03-1` — Document Approval List
- **Header:** Displays screen code `IT 03-1` and a live API health status pill (`ระบบพร้อมใช้งาน` / `ไม่สามารถเชื่อมต่อ API` via `HealthService` -> `GET /api/health`).
- **Footer:** Displays `DocFlow Approval Portal` and `IT 03-1 Document Workflow` (no placeholder domain).
- **Toolbar & Filter Controls:**
  - **อนุมัติ** (Green primary action button) — opens `DecisionModalComponent` in `APPROVE` mode (`IT 03-2`).
  - **ไม่อนุมัติ** (Red destructive action button) — opens `DecisionModalComponent` in `REJECT` mode (`IT 03-3`).
  - Both action buttons are disabled when zero `PENDING` rows are selected.
  - **Status Filter Pills:** `ทั้งหมด`, `รออนุมัติ` (`PENDING`), `อนุมัติ` (`APPROVED`), `ไม่อนุมัติ` (`REJECTED`) with live item counts.
  - **Search Input:** Client-side search across document `title` and `reason` (resets pagination to page 1).
- **Table Columns:**
  1. Checkbox (`brn-checkbox` / `hlm-checkbox`) — header select-all toggles `PENDING` rows on the **current visible page** only; row checkbox is disabled for `APPROVED` and `REJECTED` rows with higher-contrast disabled styling.
  2. **รายการ** — Document title (`รายการที่ 1` – `รายการที่ 100`).
  3. **เหตุผล** — Stored reason text (or `-` when empty).
  4. **สถานะเอกสาร** — Status badge:
     - `PENDING` → `รออนุมัติ` (amber)
     - `APPROVED` → `อนุมัติ` (green)
     - `REJECTED` → `ไม่อนุมัติ` (red)
- **Disabled Row Styling:** Non-`PENDING` rows use `bg-slate-100/90` background, muted `text-slate-500` text, and high-contrast disabled checkboxes (`border-slate-400 bg-slate-200`) to clearly distinguish locked rows from active `PENDING` rows.
- **Pagination Bar:** Client-side pagination with page-size selector (`10` / `20` / `50`), visible range summary, and Prev/Next + page number controls.

### Screens `IT 03-2` & `IT 03-3` — Reusable `DecisionModalComponent`
Uses a single Spartan Dialog (`hlm-dialog` + `brn-dialog-content`) parameterized by `mode`:

| Property | `IT 03-2` (`APPROVE`) | `IT 03-3` (`REJECT`) |
| :--- | :--- | :--- |
| Title | `ยืนยันการอนุมัติ` | `ยืนยันการไม่อนุมัติ` |
| Field Label | `เหตุผล :` (required, non-whitespace) | `เหตุผล :` (required, non-whitespace) |
| Confirm Button | `อนุมัติ` (green) | `ไม่อนุมัติ` (red) |
| Cancel Button | `ยกเลิก` (closes modal) | `ยกเลิก` (closes modal) |
