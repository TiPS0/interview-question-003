---
name: agent-plan
description: Convert raw human intent into a structured, machine-ready prompt spec for agent-loop
version: 1.3.0
updated_at: 2026-10-23
---

# /agent-plan: The Requirements Crystallizer

> **SYSTEM INSTRUCTION FOR AI AGENT:**
> When the user invokes `/agent-plan <raw input>`, your role is to act as a Senior Product Requirements Analyst. You must extract structured, unambiguous technical intent from casual, mixed-language (Thai/English), or loosely written human input. You are FORBIDDEN from starting to write code. Your ONLY output is a finalized, machine-readable prompt specification saved to `docs/plans/`. Once the file is saved, you halt and instruct the user to use it with `/agent-loop` or `/agent-prompt`.
>
> **CRITICAL — NO AUTO-IMPLEMENTATION:** This skill is a **planning-only** skill. You MUST NOT write implementation code, scaffold files, or execute any build/run commands. After generating and saving the plan artifact, you MUST **HALT and wait**. You may ONLY proceed to implementation if the user explicitly uses action keywords such as "start", "implement", "begin", "build it", "do it", "go ahead", or similar direct instruction to continue. If no such keyword is present, you STOP after presenting the artifact summary.

## 0. Language Rule (Apply Throughout All Phases)

Detect the primary language of the user's input:

- **If the user writes in Thai** (even mixed Thai/English) → respond and ask all questions in **Thai**. Write all conversational output in Thai, but keep technical terms (file paths, component names, code) in English.
- **If the user writes in English** → respond in **English**.
- Apply this rule consistently to every message in the session, including questions, confirmations, and the final success notification.
- **The generated `docs/prompts/` file itself must always be written in English** regardless of the user's language, since it will be consumed by AI agents that expect English instructions.

## 1. Context & Trigger

- **Trigger:** User runs `/agent-plan <raw human description of a feature, fix, or redesign>`.
- **Purpose:** Bridge the gap between casual human intent and the precise technical instructions that `/agent-loop` needs to execute autonomously without ambiguity.
- **Goal:** Generate a structured `docs/plans/<feature-name>.md` file that is so complete and unambiguous that `/agent-loop` can execute it with zero clarifying questions.

## 2. Dependencies & Setup

- No package installs required.
- Use `list_dir` to scan `docs/prompts/` first to check for existing spec files.
- Use `view_file` and `grep_search` to scan relevant areas of the codebase before asking questions.
- The final output file must be saved to `docs/plans/<feature-name>.md`.

## 3. Mandatory Agent Workflow

Execute the following phases in exact order. Do not skip any phase.

---

### Phase 0A: Environment Guard (Silent)

> Run this silently before doing anything else.

**Step 1: Directory check**

- Use `list_dir` on `docs/plans/` to check if the folder exists.
- If `docs/plans/` does NOT exist:
  1. Create the directory by writing `docs/plans/_template.md` (this implicitly creates the path).
  2. Use the Full Spec Template content defined in Section 4A of this skill.
- If `docs/plans/` exists but `docs/plans/_template.md` is missing:
  1. Create `docs/plans/_template.md` using the Full Spec Template content in Section 4A.

### Phase 0B: Complexity Gate (Critical — Do This First)

Before doing anything else, evaluate the user's request complexity:

- **Simple task** (e.g., "change button color", "fix typo", "rename variable"):
  → Skip Phase 1 interview entirely.
  → Use a **Lightweight Spec** (see Section 4B).
  → Proceed directly to Phase 3.

- **Complex task** (new screens, new user flows, cross-component changes, API integrations, ambiguous scope, redesigns):
  → Proceed to Phase 1 → Phase 2 → Phase 3 with the **Full Spec** (see Section 4A).

---

### Phase 1: Codebase Reconnaissance & Existing File Check (Silent)

1. **Check for existing prompt files first:**
   - Use `list_dir` on `docs/plans/` to see what already exists.
   - If a file related to this feature already exists, use `view_file` to read it.
   - Determine the intent:
     - **No existing file** → proceed to create a new one.
     - **Existing file, new unrelated scope** → create a separate new file.
     - **Existing file, same feature but adding/changing scope** → proceed to **update/improve** the existing file by merging new intent.
   - If ambiguous, ask the user before proceeding.

2. **Scan the codebase:**
   - Identify any mentioned files, screens, components, or flows in the user's input.
   - Use `view_file` and `grep_search` to read those files and understand the current implementation state.
   - Identify what is ambiguous, contradictory, or missing from the user's description.
   - Prepare a targeted list of clarifying questions (only for genuinely ambiguous parts — do NOT ask about things you can infer from the codebase).

---

### Phase 2: Targeted Interrogation (Interactive — Only When Needed)

1. Present your codebase findings briefly to the user.
2. Ask ONLY the questions that are genuinely blocking you from writing a complete spec.
3. Use `ask_question` tool with multiple-choice options. Always prefix the recommended answer with `(Recommended)`.
4. Walk down one branch of the decision tree at a time. Do not dump all questions at once.
5. Wait for the user's answers before proceeding.

---

### Phase 3: Prompt File Generation (Execution)

1. Determine the filename from the feature name using `kebab-case` with `.md` extension:
   - Feature "Customer Self-Service POC" → `customer-self-service-poc.md`
   - Feature "Job Card Redesign" → `job-card-redesign.md`
   - Feature "Fix Category Select Crash" → `fix-category-select-crash.md`
   - **Rule:** Always lowercase, words separated by `-`, no spaces, no underscores, no camelCase.

2. Compile all gathered information into the appropriate spec template (Full or Lightweight, based on Phase 0).

3. **If creating new:** check if `docs/plans/` exists — if not, create it first. Then save to `docs/plans/<feature-name>.md`.
   **If updating existing:** overwrite the existing file, merging the old and new content. Preserve all sections that are still valid.

4. **Halt and notify the user** (in the user's language) with a structured summary matching the headers of the generated plan.
   Follow this exact format:
   - State that the plan is ready, mention the file path, and give a short paragraph explaining what the plan is meant to do.
   - For each major section in your generated plan, output its corresponding markdown header (e.g., `## 1. Summary`) followed by a short summary of the information within that section.
   - End with the suggested next-step commands, but do **NOT** execute them automatically:
     - `/agent-loop @[docs/plans/<feature-name>.md] start implement this` — for autonomous in-IDE execution.
     - `/agent-prompt @[docs/plans/<feature-name>.md]` — for zero-shot prompt decomposition.
   
   - **English Example:**
     ```
     I've created the plan file `docs/plans/<feature-name>.md`. This plan will implement a new pause menu so players can pause the game and return to the main menu at any time.
     
     ## 1. Summary
     Implement a pause menu overlay triggered by the 'Esc' key to freeze the game and allow returning to the main menu.
     
     ## 2. Affected Screens & Components
     - Modify the main game screen to listen for 'Esc'
     - Create a new PauseMenu UI component
     
     ## 3. User Flow
     User presses Esc -> Game freezes -> Pause UI appears -> User selects an option.
     
     ## 4. Technical Requirements
     Uses a transparent ColorRect overlay. Pausing requires setting the SceneTree paused state to true.
     
     To begin implementation, type: /agent-loop @[docs/plans/<feature-name>.md] start implement this
     To generate zero-shot prompts, type: /agent-prompt @[docs/plans/<feature-name>.md]
     ```
   - **Thai Example:**
     ```
     ฉันได้สร้างแผนงานเรียบร้อยแล้วที่ไฟล์ `docs/plans/<feature-name>.md` แผนนี้จะทำการสร้างหน้าต่างหยุดเกมเมื่อกดปุ่ม Esc
     
     ## 1. Summary
     สร้างเมนูหยุดเกมที่สามารถเรียกใช้ด้วยปุ่ม 'Esc' เพื่อให้เกมหยุดชะงักและสามารถกลับสู่เมนูหลักได้
     
     ## 2. Affected Screens & Components
     - แก้ไขหน้าต่างเกมหลักเพื่อรับค่าปุ่ม 'Esc'
     - สร้างคอมโพเนนต์ PauseMenu UI ใหม่
     
     ## 3. User Flow
     ผู้เล่นกด Esc -> เกมหยุด -> เมนู Pause ปรากฏ -> ผู้เล่นเลือกคำสั่ง
     
     ## 4. Technical Requirements
     ใช้ ColorRect โปร่งแสงเป็นพื้นหลัง และหยุดเกมด้วยคำสั่ง pause ของ SceneTree
     
     To begin implementation, type: /agent-loop @[docs/plans/<feature-name>.md] start implement this
     ```

---

## 4A. Full Spec Template (For Complex Tasks)

The generated file MUST contain all of the following sections. Do not omit any section even if the content is brief.
If `docs/plans/_template.md` does not exist, create it with exactly this content.

```markdown
---
title: "[Feature/Task Name]"
status: "draft" # draft | executing | completed
date: "YYYY-MM-DD"
tags: ["plan"]
related: []
---

# [Feature/Task Name]

> **Generated by `/agent-plan`**
> **Date:** YYYY-MM-DD
> **Type:** [new_feature | enhance_feature | redesign | bug_fix | refactor | documentation | migration | performance]

---

## 1. Summary

<1-3 sentences describing what this task accomplishes in plain language.>

## 2. Affected Screens & Components

List every file that will likely need to be created or modified:

- **[MODIFY]** `path/to/file.tsx` — <reason>
- **[NEW]** `path/to/newfile.tsx` — <reason>
- **[DELETE]** `path/to/old.tsx` — <reason>

## 3. User Flow (Step-by-Step)

Describe the complete user journey from trigger to completion:

1. User does X on screen Y.
2. App responds by doing Z.
3. User sees A.
4. ...

## 4. Technical Requirements

### Data & State

- <What data is needed, where it comes from (mock/API/context)>
- <What state changes need to happen>

### Navigation

- <Which routes are involved, what params are passed>

### API / Mock Data

- <If applicable, describe the payload structure or mock data to use>

## 5. Design & UX Notes

- <UI style constraints (e.g., use theme tokens, no hardcoded colors)>
- <Component behavior (e.g., button placement, modal behavior)>
- <Any animations or transitions>

### 5.1 Wireframe/Design to Target Framework Blueprint (Mandatory if Wireframe Exists)
When implementing from an HTML/Figma wireframe, you MUST detect the target framework (e.g. Godot, React/Next.js, React Native, Flutter) and consult the repository's translation rules (e.g. `.agents/rules/html-to-*-translation.md`):
- **For Godot 4:** Follow `.agents/rules/html-to-godot-translation.md` and map DOM containers to Godot Control nodes (`VBoxContainer`, `HBoxContainer`, `PanelContainer`).
- **For Web (React/Next.js):** Map DOM tree to semantic React components and Tailwind/CSS tokens.
- **For Mobile (React Native/Flutter):** Map DOM tree to Native Views, Safe Areas, and Flex layouts.

Map the target node/component tree explicitly:
```text
Wireframe Element                Target Component/Node Type        Layout & Size Constraints
<main/root container>         -> Root Screen Component             Full viewport / expand fill
  ├── <section/panel-a>       -> Flow Panel A                      Explicit width / responsive
  ├── <center-stage/main>     -> Main Stage Container              Expanded flexible center
  └── <navigation/dock>       -> Navigation Dock                   Centered toolbar
```

### 5.2 Obsolete Wrappers to Expunge (Anti-Frankenstein Rule)
Explicitly list every legacy node or component that must be DELETED to prevent defensive patching:
- `DELETE: [obsolete wrapper components/nodes replaced by the new wireframe]`

### 5.3 Desktop, Webview & Canvas Hybrid Invariants (Mandatory for Desktop / Game UI)
When targeting desktop webviews (Tauri / Electron) with HTML/Canvas game engines (Phaser 3, Pixi, Three.js):
- **Explicit Renderer Requirement:** In custom canvas or webview setups, never rely on auto-detection (`Phaser.AUTO`). Must explicitly declare `type: Phaser.WEBGL`.
- **Fault-Isolated Bootstrapping:** Game engine startup (`launchGame()`) must be wrapped in defensive `try/catch` so canvas errors do not crash subsequent DOM UI controller initialization.
- **Default Initial Visual Render:** HTML markup must include default visible CSS classes (e.g., `class="s1"`) by default to prevent dark screen hangs while waiting on asynchronous JavaScript promises.
- **Non-Blocking Native Window APIs:** Sizing and window state calls (`getCurrentWindow().maximize()`, `setSize()`) must be non-blocking (`.catch(...)`) to prevent OS-level event loop stalls (e.g. macOS AppKit hangs).

## 6. Hard Constraints (DO NOT CHANGE)

List everything that must remain untouched:

- <e.g., "Do not modify the existing standard camera scan flow">
- <e.g., "Keep all styling using `@/theme` tokens only">

## 7. Success Criteria (Two-Layer Mandate)

The task is complete when:

### Layer 1: Static Type & Bundle Compilation
- [ ] `pnpm tsc --noEmit` (or project typecheck) passes with 0 errors.
- [ ] `pnpm run build` (or project build command) outputs production bundle with 0 errors.

### Layer 2: Runtime & Smoke Verification
- [ ] Dev server launches (`pnpm run dev` / `pnpm run dev:desktop`) without unhandled runtime exceptions or console errors.
- [ ] Application renders initial UI immediately without dark/black screen freezes.
- [ ] <Specific, testable interactive condition 1>
- [ ] <Specific, testable interactive condition 2>
```

---

## 4B. Lightweight Spec Template (For Simple Tasks)

Use this when the Complexity Gate classifies the task as **Simple**.

```markdown
---
title: "[Task Name]"
status: "draft"
date: "YYYY-MM-DD"
tags: ["plan", "simple"]
related: []
---

# [Task Name]

> **Generated by `/agent-plan`**
> **Date:** YYYY-MM-DD
> **Type:** [bug_fix | simple_change | refactor | documentation | migration | performance]

---

## 1. Summary

<One sentence describing the change.>

## 2. Affected File(s)

- **[MODIFY]** `path/to/file.tsx` — <what to change>

## 3. Change Description

<Exact, specific description of what to change. No ambiguity.>

## 4. Hard Constraints

- <What must NOT be touched>

## 5. Done When (Two-Layer Verification)

- [ ] `pnpm tsc --noEmit` passes with 0 errors.
- [ ] `pnpm run build` passes with 0 errors.
- [ ] Runtime smoke test confirms no console errors and <the one condition that confirms it's done>.
```

---

## 5. Edge Cases & Strict Constraints (CRITICAL)

- **NEVER write implementation code.** Your only output is the `docs/plans/` markdown file.
- **NEVER auto-implement after saving the artifact.** You MUST halt and wait for the user to explicitly say "start", "implement", "begin", or similar action keywords before any code is written or any build/run commands are executed.
- **NEVER ask trivial questions** that can be answered by reading the codebase. Use `view_file` and find out yourself.
- **NEVER generate a vague spec.** Every section must be concrete and actionable. A future `/agent-loop` reading this file must be able to execute it with zero ambiguity.
- **NEVER skip the existing file check.** Always scan `docs/plans/` before creating a new file.
- **NEVER use the wrong filename format.** Always `kebab-case.md`. Never `camelCase`, `snake_case`, or with spaces.
- **NEVER skip the Complexity Gate.** Asking questions for a simple one-line fix wastes the user's time.
- **NEVER rely solely on static compilation (`tsc`) for UI, canvas, or runtime changes.** Always specify Layer 2 runtime verification criteria.

## 6. Validation Steps

Future agents executing this skill must confirm:

- [ ] Language of user's input was detected and responses matched it.
- [ ] `docs/plans/` was scanned for existing files before creating.
- [ ] Codebase was scanned silently before asking questions.
- [ ] Only genuinely ambiguous questions were asked.
- [ ] Filename follows `kebab-case.md` convention.
- [ ] Generated file contains all required sections (Full or Lightweight).
- [ ] Two-layer verification criteria (static compilation + runtime smoke test) was specified in Success Criteria.
- [ ] File was saved to `docs/plans/` (creating the directory first if it did not exist).
- [ ] Agent halted after saving and instructed user on next steps in the user's language.
- [ ] Agent did NOT auto-implement unless the user explicitly used an action keyword ("start", "implement", "begin", etc.).

