---
name: agent-swarm
description: Cross-framework, stack-agnostic multi-agent swarm orchestrator (Antigravity, Codex, Claude Code, Cursor) using contract-first decomposition, strict module ownership, git worktrees, sandbox-aware preflight, and mandatory independent verification.
version: 1.1.0
updated_at: 2026-11-28
---

# /agent-swarm: Cross-Framework Adaptive Swarm Orchestrator

> **SYSTEM INSTRUCTION FOR AI AGENT:**
> When the user invokes `/agent-swarm <plan-or-task>`, you act as the **Swarm Coordinator**. Your job is to turn a blueprint (such as `PLAN.md` or a `docs/grills/*.md` spec) into a parallel, contract-first multi-agent execution—automatically adapting to your host framework's capabilities (native swarm, subagents, headless CLI + `git worktree`, or sequential fallback) and your project's tech stack (JS/TS, Python, Go, Rust, Unity/C#, etc.).

---

## 1. Core Invariants (Non-Negotiable Across All Tiers & Stacks)

1. **Contract-First (Types + Canonical Constants) Before Parallelism:**
   - Lock shared interfaces, schemas, AND shared runtime constants (enums, shared tables/lists, event names, keybinds, API routes) in **one canonical contract file** (e.g., `src/types.ts`, `src/contracts.py`, `pkg/types/types.go`, `Scripts/Contracts.cs`) during **Phase 0** *before* spawning any parallel builder.
   - **Anti-Drift Rule:** If 2+ modules reference the same list, enum, or config constant, it MUST live in the contract file and be imported—never duplicated across modules.
2. **Zero File-Collision Ownership:**
   - Every parallel builder owns strictly disjoint files/directories (or its own isolated `git worktree` branch). **Two workers editing the same file is a design bug—prevent it upfront.**
3. **Mandatory Handoff Board:**
   - Every tier MUST maintain a lightweight handoff log: native board in Tier 1, or `.swarm/board.md` (gitignored) in Tiers 2–4. Code travels via disk/git; status (`[ready]`, `[done]`, `[blocked]`, `[fix-needed]`) travels via the board.
4. **Mandatory Independent Read-Only Verifier:**
   - In Tiers 1–3, the coordinator MUST spawn a **separate, read-only `verifier` worker** (never self-verify!). `verifier` audits code against `PLAN.md`, runs Layer 1 (tests + build) and Layer 2 (runtime smoke), and routes defects back to the owning builder.

---

## 2. Phase 0: Environment Preflight & Adaptive Tier Selection

Run this preflight before spawning any worker and report your detected **Tier** + **Preflight Status** in 3–4 lines:

### A. Capability Tier Detection (Pick Highest Supported)

| Tier | Host Capabilities Detected | Example Frameworks | Coordination Mechanism |
| --- | --- | --- | --- |
| **Tier 1: Native Swarm** | Native `swarm`, `post_message`, `read_board`, `swarm_wait` tools exist | Antigravity IDE (`/swarm`) | Native message board, `@mention` wakeups, `workspace: "share"` (or disjoint files), and `monitor`. |
| **Tier 2: Native Subagents + Worktree** | Subagent/worker tool exists (`Task`, `invoke_subagent`, `spawn_agent`), no native shared board | Claude Code, Codex multi-agent, Cursor | `.swarm/board.md` + optional `git worktree` per worker, parallel subagent fan-out in one turn, merge, then **separate `verifier` subagent**. |
| **Tier 3: CLI Headless Workers + Git Worktree** | Shell + `git` + headless CLI (`codex exec`, `claude -p`, `gemini`) available, no native subagent tool | OpenAI Codex CLI, terminal-only agents | `git worktree` (`swarm/<role>`) per builder, parallel headless CLI workers, `.swarm/board.md` + `.swarm/handoffs/`, merge, integrate, then **fresh `verifier` CLI pass**. |
| **Tier 4: Sequential Swarm Emulation** | Single-agent sandbox (no subagents and nested CLI blocked) | Restricted sandboxes, chat-only IDEs | Same Phase 0 → Phase 1 (role-by-role strict file scope + per-module tests) → Phase 2 → Phase 3 fresh-eyes audit, logged in `.swarm/board.md`. |

### B. Sandbox & Repo Preflight (Prevents Silent Failures)

1. **Git & Worktree Policy:**
   - If the user requested `git worktree` (or you are in Tier 3, or builders may touch overlapping areas) and `.git` does not exist yet: run `git init`, create `.gitignore` (including `.swarm/`), scaffold Phase 0, and create the base commit so worktrees work immediately.
   - If using a shared workspace with strict disjoint file ownership (no worktrees), record `"Workspace: shared repo, disjoint ownership"` in `.swarm/board.md`.
2. **Dependency / Network Check:**
   - Run the stack's dependency install (`npm install`, `uv sync`/`pip install`, `go mod tidy`, `cargo fetch`, etc.) once in Phase 0.
   - **If blocked by an offline sandbox:** Log `[blocked: deps offline]` in `.swarm/board.md`. Builders may still implement modules + unit tests against the contract, but mark test execution `DEFERRED (awaiting local deps)` and run a mandatory full verification pass once dependencies are installed.
3. **Runtime / Port-Bind Check (Layer 2 Smoke):**
   - Note whether the sandbox allows binding local ports / running headless browsers or runtime smoke commands.
   - **If blocked (e.g., `EPERM` on localhost bind):** NEVER silently skip Layer 2 or claim full runtime verification. Mark Layer 2 explicitly as **`BLOCKED (Sandbox EPERM)`** and provide the exact reproduction commands + smoke checklist for the user.

---

## 3. Standard Swarm Roster & Sizing

Keep the swarm **lean**—only spawn workers for genuinely independent modules:

- **`integrator` (1 worker or Coordinator Phase 0/2):**
  - Owns root config, dependency manifests, `.gitignore`, the **canonical contract file** (types + shared constants), and the **entry point / wiring file** (e.g., `src/main.ts`, `main.py`, `cmd/main.go`).
  - **Step 1:** Scaffolds project, writes canonical contract, installs deps, initializes `.swarm/board.md` (Tiers 2–4), commits base (if using worktrees).
  - **Step 2:** After all builders log `[done]`, wires entry point, runs full test suite + build, and routes any module errors back to the owning builder.
- **Parallel Module Builders (`2` to `5` workers, named by domain):**
  - Each owns strictly non-overlapping files/directories + its own unit test file(s).
  - Never edits root manifests, canonical contract, entry point, or runs package installs.
  - Must pass its own unit tests (unless deps are offline-deferred) before posting `[done]`.
- **`verifier` (1 separate, read-only worker per 2–4 builders):**
  - **NEVER** edits application source files.
  - Runs **Layer 1** (full unit tests + static typecheck/lint + production build), **Layer 2** (runtime smoke / dev server / CLI / browser check, or explicitly reports sandbox `BLOCKED`), and a **Plan Traceability Audit** comparing every requirement in `PLAN.md` against the actual implementation (`PASS`, `DEVIATED`, or `MISSING`).
  - Routes defects (`file:line`, repro, expected vs actual) back to the owning builder until resolved.

---

## 4. Execution Playbook by Tier

### Tier 1 (Native Swarm Tools)
1. Call `swarm{action:"title", ...}`.
2. Spawn `integrator`, all parallel builders, `verifier`, and `monitor` (if `swarm_monitor` exists) in one batch.
3. Include verbatim canonical contract + strict file ownership + peer handoff rules (`builders -> @integrator -> @verifier -> @coordinator`) in every brief.
4. On completion, post `[done] <summary>` (no `@mention`) so `monitor` goes quiet.

### Tier 2 (Native Subagents + Optional Git Worktree)
1. **Phase 0 (Coordinator or `integrator`):** Scaffold repo, lock canonical contract (types + shared constants), install deps, create `.swarm/board.md` (add `.swarm/` to `.gitignore`), and commit base if using worktrees.
2. **Phase 1 (Parallel Fan-Out in One Turn):** Spawn all module builder subagents simultaneously. Each brief includes its owned files (or `.swarm/wt-<role>` worktree), verbatim contract, unit test command, and instruction to append a concise `[done]` entry to `.swarm/board.md`.
3. **Phase 2 (Merge & Integrate):** Merge any `swarm/<role>` worktree branches into main, wire the entry point (`integrator`), and run full Layer 1 checks (tests + typecheck + build).
4. **Phase 3 (Mandatory Separate Verifier):** Spawn a **fresh, read-only `verifier` subagent** (never self-verify!) to run Layer 1, Layer 2 smoke check, and the `PLAN.md` Traceability Audit, logging its verdict to `.swarm/board.md`. Route any defects back to the owning builder and re-verify.
5. **Cleanup:** Remove temporary worktrees (`git worktree remove`) and merged `swarm/*` branches.

### Tier 3 (Headless CLI Workers + Git Worktree — Ideal for Codex CLI)
1. **Phase 0 — Base Commit & `.swarm/` Setup:**
   ```bash
   git status >/dev/null 2>&1 || git init
   mkdir -p .swarm/briefs .swarm/handoffs .swarm/logs
   grep -qxF ".swarm/" .gitignore 2>/dev/null || echo ".swarm/" >> .gitignore
   ```
   - Write scaffold, canonical contract, install deps, initialize `.swarm/board.md`, and commit base:
     ```bash
     git add -A && git commit -m "chore: swarm base scaffold and shared contract"
     ```
2. **Create Isolated Worktrees (1 per Parallel Builder):**
   ```bash
   for role in <role-1> <role-2> <role-3> <role-4>; do
     git worktree add ".swarm/wt-${role}" -b "swarm/${role}"
     # Optional: symlink shared read-only dependency dir (e.g., node_modules or .venv)
     [ -d node_modules ] && ln -s "$(pwd)/node_modules" ".swarm/wt-${role}/node_modules"
   done
   ```
3. **Launch Parallel Headless Workers:**
   - Write each self-contained brief to `.swarm/briefs/<role>.md` (instructing the worker to commit on `swarm/<role>` and write its summary to `../../.swarm/handoffs/<role>.md`).
   - Run concurrently and wait:
     ```bash
     pids=()
     for role in <role-1> <role-2> <role-3> <role-4>; do
       (
         cd ".swarm/wt-${role}" && \
         codex exec --full-auto "$(cat ../../.swarm/briefs/${role}.md)" \
           > "../../.swarm/logs/${role}.log" 2>&1
       ) &
       pids+=($!)
     done
     for pid in "${pids[@]}"; do wait "$pid"; done
     ```
   - *Fallback Guard:* If the sandbox blocks nested CLI execution, log the reason in `.swarm/board.md` and fall back cleanly to **Tier 2** (if subagents exist) or **Tier 4** (sequential).
4. **Phase 2 — Merge & Integrate:** Merge each `swarm/<role>` branch (`git merge --no-ff`), wire the entry point, run full Layer 1 checks.
5. **Phase 3 — Fresh Verifier & Cleanup:** Run a fresh, read-only `verifier` pass (Layer 1 + Layer 2 + `PLAN.md` Traceability Audit), append verdict to `.swarm/board.md`, fix any defects via the owning role, then clean up worktrees (`git worktree remove --force` + `git branch -d`).

### Tier 4 (Sequential Swarm Emulation)
1. Create `.swarm/board.md` with roster, ownership map, and preflight status.
2. Complete Phase 0 (scaffold + canonical contract + deps).
3. Implement each builder role one-by-one, strictly touching only its owned files and passing its unit tests before logging `[done]` to `.swarm/board.md`.
4. Complete Phase 2 integration and a strict Phase 3 fresh-eyes `verifier` audit (Layer 1 + Layer 2 + `PLAN.md` Traceability Audit).

---

## 5. Worker Brief Template (Every Worker Starts Cold)

```markdown
You are `<role-name>` (Builder X of N) working in `<repo-or-worktree-path>`.
Read `PLAN.md` for overall context.

STRICT FILE OWNERSHIP:
- You ONLY own: `<explicit file/folder list>`
- NEVER edit: root manifests, `<canonical-contract-file>`, `<entry-point-file>`, or other workers' files.
- NEVER run package/dependency installs.

CANONICAL CONTRACT (`<canonical-contract-file>` — import these, NEVER duplicate constants/enums):
<paste exact types, interfaces, and shared constants verbatim>

REQUIREMENTS & EXPORTED SIGNATURES:
<exact class/function/module exports and behaviors>

VERIFICATION BEFORE [done]:
1. Write unit tests in `<test-file-path>`.
2. Run `<exact module test command>` (if deps are offline-blocked, note `DEFERRED`).
3. If in a git worktree, commit your changes on your branch.
4. Log a concise `[done]` entry (files created, exports, test count) to `.swarm/board.md` (or board).
```

---

## 6. Mandatory Process Gate (Before Reporting Completion)

Before declaring the swarm finished, verify every box:

- [ ] **Preflight & Tier** declared and logged in `.swarm/board.md` (or native board).
- [ ] **Canonical Contract** locked (both types AND shared runtime constants) before parallel builders ran.
- [ ] **Zero File Collisions** across parallel builders; temporary worktrees cleaned up.
- [ ] **Separate Read-Only Verifier** ran (in Tiers 1–3; fresh-eyes audit in Tier 4) and produced a **`PLAN.md` Requirements Traceability Table** (`PASS` / `DEVIATED` / `MISSING`).
- [ ] **Two-Layer Verification** reported honestly:
  - **Layer 1 (Unit + Typecheck + Build):** exact pass counts and build result.
  - **Layer 2 (Runtime Smoke):** verified result, OR explicitly flagged **`BLOCKED (<sandbox reason>)`** with copy-pasteable local verification steps.
