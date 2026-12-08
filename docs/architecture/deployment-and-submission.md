---
title: "Deployment, Runtime Requirements & GitLab Submission"
status: "approved"
date: "2026-12-08"
tags: ["architecture", "deployment", "docker", "gitlab"]
---

# Deployment, Runtime Requirements & GitLab Submission

> **Single Source of Truth** consolidated from `docs/grills/helius-tcc-submission-readiness.md`.

## 1. Supported Runtime Matrix

| Component | Requirement | Docker Base Image | Notes |
| --- | --- | --- | --- |
| **Go Backend** | Go `1.27` | `golang:1.27-alpine` | Matches latest stable Go 1.27.x |
| **Angular Frontend** | Node `^22.22.3 \|\| ^24.15.0 \|\| >=26.0.0` | `node:24-alpine` | Angular CLI `22.3.0` fails on Node `<22.22.3` (e.g., `v22.20.0`) |
| **Database** | PostgreSQL 16 | `postgres:16-alpine` | Auto-migrated & seeded with 50 mockup rows on startup |

## 2. Package Naming (`example.com`)

- **Backend Go module:** `example.com/interview-question-003/backend` (`backend/go.mod`)
- **Root NPM package:** `@example/interview-question-003` (`package.json`)
- **Frontend NPM package:** `@example/frontend` (`frontend/package.json`)
- **UI Branding:** `DocFlow` (kept in UI/HTML metadata) with screen codes `IT 03-1`, `IT 03-2`, and `IT-03-3`.

## 3. Sharing & Testing Workflow for Reviewers

1. **Primary (Zero Local Version Issues):**
   ```bash
   git clone https://gitlab.com/TiPS0/interview-question-003.git
   cd interview-question-003
   docker compose up --build
   ```
   - Frontend: `http://localhost` (or `http://localhost:4200` in dev mode)
   - Backend Healthcheck: `GET /api/health` (verifies PostgreSQL connectivity)
2. **Local Dev (Requires Go 1.27+ and Node 24.15+ / 22.22.3+):**
   ```bash
   nvm use   # reads .nvmrc (24.15.0)
   npm run install:all
   npm run dev
   ```
3. **GitLab Repository:**
   - URL: `https://gitlab.com/TiPS0/interview-question-003` (Public)
   - Remote setup: `git remote add gitlab https://gitlab.com/TiPS0/interview-question-003.git && git push -u gitlab main`
