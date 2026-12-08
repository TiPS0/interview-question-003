---
title: "Offline App Shell & PWA Architecture"
status: "proposed"
date: "2026-12-08"
tags: ["architecture", "pwa", "service-worker", "angular", "nginx"]
related: ["grill-offline-app-shell-pwa", "arch-document-approval"]
---

# Architecture: Offline App Shell & PWA

> **AI Agent Instructions:** Single source of truth for DocFlow's Service Worker, App Shell caching, and offline server-down behavior.

## 1. Overview

DocFlow uses Angular's `@angular/service-worker` (`ngsw-worker.js`) in production and preview builds to cache the static **App Shell** (`index.html`, JS/CSS bundles, SVG icons, `manifest.webmanifest`) in the browser.

When the backend (or even the local frontend static server) is shut down and the user refreshes the browser:
1. The Service Worker intercepts the navigation request and serves the cached `index.html` and static bundles.
2. Angular boots and renders the full page layout.
3. `/api/health` and `/api/documents` bypass the Service Worker cache, hit the network, and fail.
4. The UI clears any stale in-memory document state, displays `0` counts, shows the retry error state, and sets the header badge to `ไม่สามารถเชื่อมต่อ API`.

## 2. Rules & Conventions

- **No API Caching:** `frontend/ngsw-config.json` MUST NOT define `dataGroups` for `/api/**`, and `navigationUrls` MUST exclude `!**/api/**`. The UI must never display stale cached documents as live data when the server is down.
- **Production/Preview Only:** `provideServiceWorker` MUST use `enabled: !isDevMode()` so `npm run dev` (`ng serve`) remains fast and free of stale Service Worker caches.
- **No-Cache Control Files:** Both `frontend/nginx.conf` and `scripts/preview-server.mjs` MUST serve `/ngsw.json` and `/ngsw-worker.js` with `Cache-Control: no-cache, no-store, must-revalidate`.
- **Consistent Error State:** `ApprovalPageComponent.loadDocuments()` MUST clear `documents` (`[]`) and `selectedIds` (`new Set()`) on HTTP error so filter pill counts match the empty/error table state.

## 3. Request Flow (Offline vs Online)

```text
Browser Refresh (http://localhost:4200)
  │
  ▼
Service Worker (ngsw-worker.js)
  ├─ Navigation / Static Asset ──▶ Served from Cache Storage (App Shell renders)
  └─ /api/health, /api/documents ─▶ Network-Only (never cached)
       ├─ Backend Up   ──▶ 200 OK   ──▶ Online badge + Document rows
       └─ Backend Down ──▶ Error    ──▶ Offline badge + Data cleared + Retry UI
```
