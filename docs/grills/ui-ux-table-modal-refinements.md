---
title: "UI/UX, Table Pagination/Filtering & Modal Validation Refinements"
status: "approved"
date: "2026-12-08"
tags: ["grill", "ui", "ux", "pagination", "modal", "seed"]
related: ["grill-document-approval-system", "design-document-approval-ui"]
---

# Grill: UI/UX, Table Pagination/Filtering & Modal Validation Refinements

> **Audit Date:** 2026-12-08  
> **Auditor:** agent-grill v1.2.0  
> **Status:** ✅ Approved by User (Ready for Implementation)

---

## 1. Concept Summary

Address four UI/UX and data-scale issues discovered during live UI testing of `IT 03-1`, `IT 03-2`, and `IT 03-3`:
1. **Remove `example.com` branding** from the top-right status pill and bottom-left footer in `ApprovalPageComponent` (and `index.html` meta description), replacing the top-right pill with live backend health status via `HealthService`.
2. **Increase disabled row contrast** for `APPROVED` / `REJECTED` rows so locked rows and disabled checkboxes are immediately distinguishable from `PENDING` rows.
3. **Scale seed data from 10 to 100 rows** with random statuses (`PENDING`, `APPROVED`, `REJECTED`) and add client-side **pagination, status filtering, text search, and page-size controls** to the document table.
4. **Fix modal outside-click validation flash** where clicking the backdrop (or Cancel/`X`) while `<textarea>` is focused triggers `(blur)` -> `touched.set(true)` -> red validation warning during the close transition.

---

## 2. Logic Audit & Interrogation (Devil's Advocate)

### 🔴 Risk 1: Stale `example.com` References & Unchecked Health Pill State
**Problem:** `example.com` is hardcoded in `approval-page.component.html` (header pill & footer), `index.html` (`<meta name="description">`), and `approval-page.component.spec.ts`. Simply deleting the header pill loses system connectivity feedback, while calling `HealthService.getHealth()` without error handling could leave the pill stuck or throw unhandled errors.
**Resolution:**
- Footer left text: change `DocFlow Approval Portal · example.com` to `DocFlow Approval Portal`.
- Top-right status pill: wire to `HealthService.getHealth()` with a signal (`apiStatus = signal<'checking' | 'online' | 'offline'>('checking')`). Display emerald dot + `ระบบพร้อมใช้งาน` when `200 OK`, amber dot + `กำลังตรวจสอบ...` while checking, and red dot + `ไม่สามารถเชื่อมต่อ API` on error.
- Update `index.html` meta description to remove `for example.com`.

### 🔴 Risk 2: Disabled Row Visual Ambiguity
**Problem:** Non-`PENDING` rows currently only apply `bg-slate-50/60`, which is nearly indistinguishable from white `bg-white` rows, while title/reason text stays `text-slate-900` / `text-slate-600` and `hlm-checkbox` uses light `border-input` with `disabled:opacity-50`.
**Resolution:**
- Apply `bg-slate-100/90 hover:bg-slate-100 text-slate-500` to disabled (`doc.status !== 'PENDING'`) `<tr>` rows, and mute title/reason cell text (`text-slate-500`) compared to crisp `PENDING` rows (`bg-white hover:bg-slate-50/70`, `text-slate-900`).
- Enhance disabled checkbox contrast via class binding or `hlm-checkbox` styling (`disabled:bg-slate-200 disabled:border-slate-400 disabled:opacity-75`).

### 🔴 Risk 3: Pagination + Filtering + "Select All" Scope & Out-of-Bounds Page Bug
**Problem:**
1. **Out-of-bounds page:** If the user is on Page 8 and filters by status `REJECTED` (only 3 pages), `currentPage()` stays at 8 and renders an empty table.
2. **Select-All scope ambiguity:** Selecting the header checkbox on Page 1 of 100 rows could silently select 40+ off-screen `PENDING` rows across other pages, causing accidental bulk approvals/rejections.
3. **Existing DB seed guard:** `MigrateAndSeed` currently checks `if count == 0`. An existing Docker Postgres volume with 10 rows would not receive the 100-row dataset unless handled.
**Resolution:**
- Use **client-side** `computed()` signals in `ApprovalPageComponent` (instant for 100 rows, zero extra backend roundtrips):
  - `statusFilter`: `'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'` (with live counts per status).
  - `searchQuery`: case-insensitive substring match on `title` or `reason`.
  - `pageSize`: `10 | 20 | 50` (default `10`).
  - `currentPage`: 1-based; automatically reset to `1` whenever `statusFilter`, `searchQuery`, or `pageSize` changes, and clamped to `totalPages()` after data reload.
  - `pagedDocuments`: slice of `filteredDocuments()` for the current page.
- Scope header **"Select All" checkbox** (`allPageSelectableChecked`, `somePageSelectableChecked`, `togglePageAll`) to **`PENDING` rows on the current visible page only**, while preserving `selectedIds()` across page switches (and showing total selected count in the toolbar with a quick "ล้างที่เลือก" / clear selection option when > 0).
- In `backend/internal/database/postgres.go`, seed up to 100 rows when `count < 100` (inserting `รายการที่ {count+1}` through `รายการที่ 100` with deterministic-random statuses and matching Thai reasons for `APPROVED`/`REJECTED` rows), so both fresh and existing 10-row databases scale cleanly to 100 rows without duplicating existing IDs.

### 🔴 Risk 4: Modal `(blur)` Firing Before Backdrop/Cancel Close
**Problem:** In `DecisionModalComponent`, `<textarea (blur)="onReasonBlur()">` sets `this.touched.set(true)`. When the user clicks outside the modal (backdrop) or clicks Cancel/`X`, the `<textarea>` blurs **before** `onDialogClosed()` / `onCancel()` completes, causing `showValidationError()` (`this.touched() && !this.isReasonValid()`) to turn `true` and flash the red border + `"กรุณาระบุเหตุผลก่อนยืนยัน"` during the dialog close animation.
**Resolution:**
- Remove `(blur)="onReasonBlur()"` from triggering validation when closing. Instead:
  - Validate on **Confirm click** (`onConfirm()` sets `touched.set(true)`), and clear/re-evaluate on input (`onReasonInput()`).
  - Explicitly reset `this.touched.set(false)` and `this.reason.set('')` inside both `onCancel()` and `onDialogClosed()` (in addition to the `open()` effect), guaranteeing zero red validation flash on backdrop click, `Escape` key, `X` button, or `ยกเลิก` button.

---

## 3. Implementation Plan

### Backend (`backend/`)
1. **`backend/internal/database/postgres.go`**:
   - Update `MigrateAndSeed` to ensure at least 100 rows exist (`if count < 100`), generating rows from `count + 1` to `100` with `math/rand/v2` (or `math/rand` with deterministic seed or `time.Now()`) across `PENDING`, `APPROVED`, and `REJECTED` statuses, and realistic Thai reasons for `APPROVED`/`REJECTED` rows (empty `""` for `PENDING`).
   - Update docstring comment on `MigrateAndSeed` to reflect 100 rows.

### Frontend (`frontend/`)
2. **`frontend/src/index.html`**:
   - Remove `for example.com` from `<meta name="description">`.
3. **`frontend/src/app/pages/approval/approval-page.component.ts` & `.html`**:
   - Inject `HealthService` to drive top-right API status badge (`ระบบพร้อมใช้งาน` / `กำลังตรวจสอบ...` / `ไม่สามารถเชื่อมต่อ API`) and remove `example.com` from header & footer.
   - Add signal-based table state: `statusFilter`, `searchQuery`, `pageSize` (10/20/50), `currentPage`, `filteredDocuments`, `totalPages`, `pagedDocuments`, and status count badges.
   - Add UI controls: status filter tabs/pills, search input, pagination bar (showing range e.g. `1-10 จาก 100 รายการ`, page size selector, Prev/Next & page buttons).
   - Scope header select-all checkbox to `pagedDocuments` `PENDING` rows (`togglePageAll`, `allPageSelectableChecked`, `somePageSelectableChecked`, `hasNoPageSelectable`).
   - Style non-`PENDING` rows with `bg-slate-100/90 hover:bg-slate-100 text-slate-500` and higher-contrast disabled checkboxes.
4. **`frontend/src/app/components/decision-modal/decision-modal.component.ts`**:
   - Remove `(blur)="onReasonBlur()"` validation trigger (or guard it) and reset `touched.set(false)` + `reason.set('')` in `onCancel()` and `onDialogClosed()`.
5. **Unit & Component Specs (`*.spec.ts`)**:
   - Update `approval-page.component.spec.ts` (remove `example.com` assertion, add tests for `HealthService` status pill, status filtering, search, pagination, page-scoped select-all, and disabled row styling).
   - Update `decision-modal.component.spec.ts` (verify backdrop/cancel close does NOT set `showValidationError()` or render red warning).

### Verification Strategy (Two-Layer)
- **Layer 1 (Static & Unit Tests):**
  - `cd backend && go test ./...`
  - `cd frontend && npm run build && npm test -- --watch=false`
- **Layer 2 (Runtime Smoke Verification):**
  - Run backend + frontend dev server (`ng serve` / `docker compose`), inspect browser console for zero errors, verify 100 rows render with pagination/filter, verify disabled row contrast, verify top-right live status & footer without `example.com`, and verify clicking outside `IT 03-2`/`IT 03-3` modal closes cleanly without red validation flash.
