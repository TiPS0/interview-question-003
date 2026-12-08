---
title: "Offline App Shell (YouTube-style PWA)"
status: "approved"
date: "2026-12-08"
tags: ["grill", "architecture", "pwa", "service-worker", "angular"]
related: ["arch-offline-app-shell-pwa", "design-document-approval-ui"]
---

# Grill: Offline App Shell (YouTube-style PWA)

> **Audit Date:** 2026-12-08  
> **Auditor:** agent-grill v1.2.0  
> **Status:** ✅ Approved Plan (Ready for Implementation — Halted per `/agent-grill`)

---

## 1. Concept Summary

Enable the DocFlow Angular frontend to behave like a modern Progressive Web App (e.g., YouTube):
- When the servers are running and `http://localhost:4200` is opened, the app loads normally, registers a Service Worker, and caches the static App Shell (`index.html`, JS/CSS bundles, SVG assets, manifest).
- When the terminal is shut down (killing both frontend and backend servers) and the user refreshes the browser (`F5`), the browser no longer shows `This site can’t be reached` (`ERR_CONNECTION_REFUSED`). Instead, the Service Worker serves the cached App Shell layout, API calls fail against the down backend, all document data/counts are cleared, and the header status badge displays `ไม่สามารถเชื่อมต่อ API` (server down).

---

## 2. Logic Audit & Interrogation (Devil's Advocate)

### 🔴 Risk 1: `ng serve` (Dev Mode) Does Not Support `@angular/service-worker`
**Problem:** Running `npm run dev` executes `ng serve` on `localhost:4200`, which serves unbundled Vite/esbuild modules from memory and disables `ngsw-worker.js`. Moreover, registering a Service Worker on `localhost:4200` during active development risks a "zombie cache" where old bundles are served over new code edits.
**Resolution (User Approved):**
- Keep `npm run dev` (`ng serve`) fast and Service-Worker-free for normal coding.
- Enable `@angular/service-worker` (`ngsw-config.json`) in **production builds** (`frontend/angular.json` `production` configuration and Docker `nginx`).
- Add a zero-dependency local preview workflow (`npm run preview` + `scripts/preview-server.mjs`) that builds the production bundle, serves `frontend/dist/frontend/browser` on `http://localhost:4200`, and proxies `/api/*` to `http://localhost:8080` so the full YouTube-style offline behavior can be verified locally without Docker.

### 🔴 Risk 2: Caching `/api/*` Would Serve Stale Data Instead of "Data Gone & Server Down"
**Problem:** Standard PWA templates often add `dataGroups` in `ngsw-config.json` to cache API responses for offline reading. That would violate the requirement: when the server is down, data must be gone and the server status must say down.
**Resolution:**
- Configure `ngsw-config.json` with **ONLY `assetGroups`** (App Shell: `index.html`, `manifest.webmanifest`, `/*.css`, `/*.js`, `/*.svg`).
- Explicitly **omit `dataGroups`** for `/api/**` and exclude `/api/**` from `navigationUrls` (`"!**/api/**"`) so all `/api/health` and `/api/documents` requests always hit the network and fail fast when the backend is down.

### 🔴 Risk 3: Stale In-Memory Data & Counts on In-App Refresh Failure
**Problem:** In `frontend/src/app/pages/approval/approval-page.component.ts`, `loadDocuments()` currently sets `loadError` and `loading.set(false)` on error, without clearing `documents()` or `selectedIds()`. On a full browser refresh (`F5`) `documents()` starts empty (`[]`), but on an in-app "รีเฟรช" click after the server goes down, `statusCounts()` in the filter pills would still display stale counts.
**Resolution (User Approved):**
- In `ApprovalPageComponent.loadDocuments()` `error` handler, explicitly reset `this.documents.set([])` and `this.selectedIds.set(new Set())` so filter pill counts (`0`) and table state stay 100% consistent with "data are gone".
- Also listen to browser `online` / `offline` events (cleaned up via `DestroyRef`) to trigger `refresh()` when connectivity returns and immediately reflect `'offline'` when the browser drops offline.

### 🔴 Risk 4: HTTP Caching of `ngsw.json` & `ngsw-worker.js` in Nginx / Preview Server
**Problem:** If `nginx.conf` or the preview server allows the browser to cache `ngsw.json` or `ngsw-worker.js`, the browser may fail to detect new App Shell deployments.
**Resolution:**
- Configure `Cache-Control: no-cache, no-store, must-revalidate` for `/ngsw.json` and `/ngsw-worker.js` in both `frontend/nginx.conf` and `scripts/preview-server.mjs`.

---

## 3. Implementation Plan

### Step 1: Install & Configure `@angular/service-worker`
- Install `@angular/service-worker` matching `@angular/core` (`^22.3.0`) in `frontend/`.
- Add `frontend/ngsw-config.json`:
  - `index`: `/index.html`
  - `navigationUrls`: `["/**", "!/**/*.*", "!/**/*__*", "!/**/*__*/**", "!**/api/**"]`
  - `assetGroups`: `app` (`prefetch` for `/index.html`, `/manifest.webmanifest`, `/*.css`, `/*.js`) and `assets` (`lazy` / `prefetch` for `/*.svg`, `/assets/**`).
  - No `dataGroups` for `/api/**`.
- Add `frontend/public/manifest.webmanifest` and link it in `frontend/src/index.html`.
- Update `frontend/angular.json` (`build.configurations.production.serviceWorker: "ngsw-config.json"`).
- Register `provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode(), registrationStrategy: 'registerWhenStable:30000' })` in `frontend/src/app/app.config.ts`.

### Step 2: Update `ApprovalPageComponent` Offline Data-Clearing Behavior
- In `frontend/src/app/pages/approval/approval-page.component.ts`:
  - Clear `this.documents.set([])` and `this.selectedIds.set(new Set())` inside `loadDocuments()`'s `error` callback.
  - Add `window` `online` / `offline` listeners (using `DestroyRef`) so `apiStatus` updates immediately on `offline` and triggers `refresh()` on `online`.
- Update `frontend/src/app/pages/approval/approval-page.component.spec.ts` to assert that `documents()` and `selectedIds()` are cleared when `getDocuments()` fails after previously loading data.

### Step 3: Update Nginx & Add Local Preview Server
- Update `frontend/nginx.conf` to serve `/ngsw.json` and `/ngsw-worker.js` with `Cache-Control "no-cache, no-store, must-revalidate"`.
- Add `scripts/preview-server.mjs` (zero-dependency Node `http` server) that:
  - Serves `frontend/dist/frontend/browser` on `PORT` (default `4200`) with SPA fallback to `index.html`.
  - Sets `no-cache` headers on `ngsw.json` and `ngsw-worker.js`.
  - Proxies `/api/*` to `http://localhost:8080` (returning `502 Bad Gateway` JSON when backend is down).
- Add root `package.json` scripts:
  - `"preview:front": "npm --prefix frontend run build && node scripts/preview-server.mjs"`
  - `"preview": "concurrently -n BACK,FRONT -c blue,green \"cd backend && go run ./cmd/server\" \"npm run preview:front\""`

### Step 4: Two-Layer Verification (Mandatory)
- **Layer 1 (Static & Unit):**
  - `npm run test:front` (`ng build` + `ng test --watch=false`)
  - `npm run test:back` (`go vet ./...` + `go test -v ./...`)
- **Layer 2 (Runtime Smoke — Offline Refresh Test):**
  1. Run `npm run preview` and open `http://localhost:4200`.
  2. Verify documents load, `apiStatus` shows `ระบบพร้อมใช้งาน`, and DevTools → Application → Service Workers shows `ngsw-worker.js` activated.
  3. Kill the terminal (`Ctrl+C`) so both backend and frontend servers stop.
  4. Refresh `http://localhost:4200` (`F5`) in the browser.
  5. Confirm: App Shell layout renders (no `This site can’t be reached`), filter counts are `0`, error state `ไม่สามารถโหลดรายการเอกสารได้ กรุณาลองใหม่อีกครั้ง` is displayed, and header badge shows `ไม่สามารถเชื่อมต่อ API`.
