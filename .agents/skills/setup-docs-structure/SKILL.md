---
name: setup-docs-structure
description: Scaffold AI-optimized documentation directory with Context Knowledge Graph
version: 1.6.0
updated_at: 2026-12-01
---

# AI Documentation Scaffolding Guide

> **SYSTEM INSTRUCTION FOR AI AGENT:**
> Your task is to scaffold a comprehensive, AI-optimized documentation structure in the `docs/` folder of this project. Read this entire document AND all required sibling files listed in Phase 0 below, then use your file creation tools to generate the exact directory structure and populate the files. Do not ask for clarification, simply execute the scaffold.
>
> **CRITICAL RULE: NON-DESTRUCTIVE SCAFFOLDING**
> You MUST NOT overwrite any existing files. If a file (such as `docs/scripts/README.md`, `docs/README.md`, or any `_template.md`) already exists, you MUST leave it untouched to preserve the user's custom data and modifications. Only create files that do not currently exist.

---

## Phase 0: Read Required Files (MANDATORY)

> **CRITICAL — You MUST complete this phase before doing anything else.**

This skill relies on sibling resource files in the `resources/` directory. Read them NOW using `view_file` before executing any steps:

| #   | File                                                                            | Purpose                                                               |
| --- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| 1   | `.agents/skills/setup-docs-structure/resources/context-knowledge.template.html` | Exact HTML content for `docs/context-knowledge.html`                  |
| 2   | `.agents/skills/setup-docs-structure/resources/build-knowledge-graph.py`        | Cross-platform Python builder (primary generator)                     |

**Do NOT proceed to Section 1 until you have called `view_file` on the resource files above.**
The content you will write in sections 4.1 and 4.2 comes verbatim from these files — not from memory.

## 1. Directory Structure to Scaffold

Create the following folders. Create any missing parent directories automatically.

```text
docs/
├── api/
├── architecture/
├── assets/                       ← Visual assets, screenshots, and illustrations
├── decisions/
├── design/
├── features/
├── grills/
├── references/                   ← Permanent visual references, benchmarks & before/after screenshots
│   └── README.md
├── research/
├── context-knowledge.html        ← Context Knowledge Graph (JSON-LD + D3 visualization)
├── manifest.json                 ← Synchronized document retrieval index for agents
└── scripts/
    └── README.md
```

_(Note: Do not create or leave build generator scripts inside `docs/scripts/`. Generator scripts live permanently in `.agents/skills/setup-docs-structure/resources/` and must never pollute `docs/scripts/`.)_

## 2. Root Documentation Files

Create these standard files at the root of the `docs/` folder ONLY IF THEY DO NOT ALREADY EXIST.

### `docs/README.md`

**Instruction:** Write this exact content so human developers and AI agents understand the entire documentation structure.

```markdown
# Project Documentation

Welcome to the documentation hub. This directory is structurally designed to support both human developers and AI coding agents.

> **AI Agent Instructions:** Before writing documentation or generating code, check the `_template.md` file inside the relevant folder. These templates contain specific instructions, rules, and standard formats you MUST follow.

## Directory Structure

### Living Documents (Continuously Updated)

These folders and files contain active standards. They are edited in-place as the project evolves.

- **`README.md`**: You are here. The entry point.
- **`manifest.json`**: The metadata index used by the search script and context loaders.
- **`glossary.md`**: Domain terms to ensure consistent naming.
- **`architecture/`**: System-level rules, tech stack, and hard project conventions.
- **`design/`**: Shared visual tokens, design patterns, and UI rules.
- **`api/`**: API endpoint contracts, request payloads, and response codes.

### Append-Only Archives (Historical Records)

These folders are append-only. We add new files instead of rewriting old ones.

- **`changelog.md`**: Chronological log of shipped features and versions.
- **`features/`**: One document per completed feature (UI flow, state management, components).
- **`decisions/`**: Architecture Decision Records (ADRs) explaining _why_ technical choices were made.
- **`research/`**: Exploratory findings, dead ends, and feasibility notes.
- **`references/`**: Permanent visual references, competitor/game screenshots, and before/after comparisons linked by docs so future sessions never lose uploaded context.

### Code & Execution

- **`scripts/`**: Executable scripts and raw data files. AI agents should create subfolders here (e.g. `mockup-sql/` or `ota-update/`) when storing code snippets, SQL dumps, or build logic referenced in the docs.
```

### `docs/manifest.json`

**Instruction:** This file serves as the structured retrieval layer and metadata index for AI context loaders, IDE agents, and search scripts. It is automatically populated and synchronized whenever `build-knowledge-graph.py` runs.

```json
{
  "project": "{{PROJECT_NAME}}",
  "last_built": "YYYY/MM/DD HH:MM",
  "total_documents": 0,
  "documents": []
}
```

Each item inside `"documents"` contains:
- `id`: Unique document ID (e.g. `design-taskbar-ui-and-window-enhancements`).
- `title`: Extracted title (from YAML frontmatter or first markdown `# Heading`).
- `filename`: Base filename (`taskbar-ui-and-window-enhancements.md`).
- `path`: Relative path from project root (`docs/design/taskbar-ui-and-window-enhancements.md`).
- `category`: Documentation domain/folder name (`design`, `architecture`, etc.).
- `status`: Lifecycle status (`active`, `draft`, `proposed`, etc.).
- `date`: Document or last modification date.
- `tags`: Array of taxonomy tags and keywords.
- `summary`: Short extract/abstract of document contents.
- `related`: Array of linked document IDs.

### `docs/glossary.md`

**Instruction:** Provide a template for business wording so agents and humans don't mix up terms.

```markdown
# Glossary

Define your project's business logic terms here to ensure AI agents and human developers use consistent naming (e.g. avoiding mixing up "User" vs "Customer").

## Core Entities

- **[Term 1]**: [Definition]
- **[Term 2]**: [Definition]
```

### `docs/changelog.md`

**Instruction:** Provide the standard Keep a Changelog pattern.

```markdown
# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Initial AI documentation scaffold.
```

### `docs/references/README.md`

**Instruction:** Create this file ONLY IF IT DOES NOT ALREADY EXIST. This explains the purpose of `docs/references/` and prevents AI agents from linking to ephemeral chat upload filenames.

```markdown
# References Directory

> **AI Agent Instructions:** Store permanent visual and media reference files here (e.g., competitor/game screenshots, UI moodboards, before/after comparisons, and external diagrams) so future conversation sessions and developers can inspect them directly from the repository instead of relying on ephemeral chat uploads.

## Naming & Organization Rules

1. **Use `kebab-case` descriptive filenames:** Avoid raw camera/chat filenames like `39622_0.jpg` or `image1.png`. Rename files to describe their subject and context (e.g., `orna-map-reference.jpg`, `current-godot-map-before.jpg`).
2. **Link via relative Markdown paths:** When referencing images from `docs/grills/`, `docs/design/`, `docs/architecture/`, or `docs/research/`, use relative paths such as `../references/<filename>.jpg` so links work both in Markdown viewers and in `docs/context-knowledge.html`.
3. **Subfolders for large sets:** If a topic has 5+ reference images, group them in a `kebab-case` subfolder (e.g., `docs/references/gps-world-map/`).
4. **Difference from `docs/assets/`:** Use `docs/assets/` for project-owned diagrams, illustrations, and shipped documentation graphics; use `docs/references/` for external inspirations, benchmarks, and before/after visual comparisons.
```

### `docs/scripts/README.md`

**Instruction:** Create this file ONLY IF IT DOES NOT ALREADY EXIST. This teaches AI agents how to store executable scripts and code.

```markdown
# Scripts Directory

> **AI Agent Instructions:** This directory is used to store executable scripts, raw mock data, SQL dumps, or complex logic referenced by the documentation.

## Rules for Storing Scripts

When you (the AI agent) need to record a script or code logic, you must decide whether to create a single file or a new folder based on these rules:

1. **Standalone Files:** If the script is a simple, single file (like `search-docs.sh`), create it directly in the root of `/docs/scripts/`.
2. **Subfolders:** If the script logic requires multiple files, complex data, or related `README` notes, you MUST create a dedicated subfolder for it (e.g., `/docs/scripts/mockup-sql/`).
```

## 3. The `_template.md` Standards (CRITICAL)

Create the following `_template.md` files in their respective folders.

**CRITICAL AGENT INSTRUCTION:** For any missing templates that you create, you must include the exact YAML frontmatter and the `> **AI Agent Instructions:**` block provided below. This enforces structured outputs and allows the AI context loaders to safely parse the documents. Remember: DO NOT OVERWRITE existing `_template.md` files.

### `docs/features/_template.md`

```markdown
---
title: "[Feature Name]"
status: "draft" # draft | in-progress | completed
date: "YYYY-MM-DD"
tags: ["feature", "ui"]
related: []
---

# Feature: [Feature Name]

> **AI Agent Instructions:** This document defines a shipped or in-progress feature. When implementing this feature, strictly follow the "Component Structure" and "State Management" sections.

## 1. User Flow

_Describe the user journey. What does the user see and do step-by-step?_

- Step 1:
- Step 2:

## 2. Component Structure

_List the React/React Native components involved and their hierarchy/folder paths._

## 3. State Management & Data Fetching

_How is data handled? (e.g., Zustand, Context, local state, React Query)_

## 4. Edge Cases & Error Handling

_What could go wrong and how should the UI respond?_
```

### `docs/decisions/_template.md`

```markdown
---
title: "[Decision Name]"
status: "proposed" # proposed | accepted | rejected | deprecated
date: "YYYY-MM-DD"
tags: ["decision", "architecture"]
related: []
---

# Decision: [Decision Name]

> **AI Agent Instructions:** This is an Architecture Decision Record (ADR). Read this to understand _why_ a specific technical choice was made so you do not accidentally reverse it or propose conflicting solutions.

## 1. Context

_What is the exact problem or situation that requires a technical decision to be made?_

## 2. Options Considered

_What were the alternative solutions you evaluated before deciding?_

- **Option A:** [Description] (Pros: X / Cons: Y)
- **Option B:** [Description] (Pros: X / Cons: Y)

## 3. Decision

_Which option did we choose and why? Be explicit about the trade-offs we are accepting._

## 4. Consequences

_What is the impact of this decision? (e.g., larger bundle size, faster development, requires new team skills, affects database migrations)._
```

### `docs/architecture/_template.md`

```markdown
---
title: "[Architecture Domain]"
status: "active"
date: "YYYY-MM-DD"
tags: ["architecture", "core"]
related: []
---

# Architecture: [Domain]

> **AI Agent Instructions:** This is a "living document". Do not create new files using this template for every minor change. Instead, update the existing architecture documents. Read these documents to understand the foundational rules of the system before proposing structural changes.

## 1. Overview

_Explain the core architectural concept (e.g., Routing strategy, Database schema, Authentication flow)._

## 2. Rules & Conventions

_List the hard rules that human developers and AI agents MUST follow when working in this domain._

- **Rule 1:**
- **Rule 2:**

## 3. Diagram / Structure

_Provide a high-level folder structure or reference an image link to visualize the architecture._
```

### `docs/design/_template.md`

````markdown
---
title: "[Design Pattern]"
status: "active"
date: "YYYY-MM-DD"
tags: ["design", "ui", "ux"]
related: []
---

# Design: [Pattern Name]

> **AI Agent Instructions:** This is a "living document" detailing UI/UX standards. When generating UI code, you MUST use the tokens and patterns defined here instead of hardcoding raw CSS/styles or reinventing components.

## 1. Pattern Description

_What is this design pattern? (e.g., "Standard Form Layout", "Card Styles", "Button Hierarchies")_

## 2. Design Tokens

_Which theme variables, tailwind classes, or stylesheet tokens should be used?_

- **Colors:**
- **Spacing:**

## 3. Code Example

_Provide a minimal code snippet demonstrating the correct usage of this pattern in actual code._

```javascript
// Example component using the correct design tokens
```
````

````

### `docs/api/_template.md`
```markdown
---
title: "[API Endpoint/Domain]"
status: "active"
date: "YYYY-MM-DD"
tags: ["api", "backend"]
related: []
---

# API: [Endpoint or Domain Name]

> **AI Agent Instructions:** This document defines external or internal API contracts. Use this when writing data fetching logic to ensure the correct endpoints, HTTP methods, and payload shapes are used.

## 1. Endpoint Details
- **Base URL:** `/api/v1/...`
- **Method:** `GET | POST | PUT | DELETE`
- **Auth Required:** `Yes/No (Token Type)`

## 2. Request Payload
*Describe the expected body or query parameters in JSON format.*
```json
{
  "example": "data"
}
````

## 3. Response Shape

_Describe the expected response format and status codes._

- **200 OK:**

```json
{
  "success": true
}
```

- **400 Bad Request:** (Error handling details)

````

### `docs/research/_template.md`
```markdown
---
title: "[Research Topic Name]"
status: "draft" # draft | completed | rejected
date: "YYYY-MM-DD"
tags: ["research"]
related: []
---

# Research: [Topic Name]

> **AI Agent Instructions:** When reading this file, use the "Findings" section to understand the context and limitations of the technology, and strictly follow the "Implementation Pattern" section when generating code.

## 1. Objective
*What is the primary goal of this research? What specific problem are we trying to solve or what library are we evaluating?*

## 2. Findings
*Summarize the data gathered from web research, API documentation, or feasibility studies.*
- **Key Insight 1:** [Description]
- **Key Insight 2:** [Description]
- **Constraints/Limitations:** [What can't be done?]

## 3. Implementation Pattern (For AI to Follow)
*Provide the exact architectural pattern, code structure, or folder location the AI should use when implementing this feature in the codebase.*
```typescript
// Example code pattern that AI should replicate
function examplePattern() {
  // ...
}
````

## 4. Dependencies Needed

_List any NPM packages, external libraries, or environment variables that need to be configured._

## 5. Action Items

_List the next steps required to turn this research into a shipped feature._

- [ ] Step 1
- [ ] Step 2

```

### `docs/grills/_template.md`

```markdown
---
title: "[Grill Topic Name]"
status: "proposed" # proposed | approved | rejected
date: "YYYY-MM-DD"
tags: ["grill", "architecture"]
related: []
---

# Grill: [Topic Name]

> **Audit Date:** YYYY-MM-DD  
> **Auditor:** agent-grill v1.1.0  
> **Status:** ⚠️ Pending User Feedback

---

## 1. Concept Summary

<Summary of what is being proposed>

---

## 2. Logic Audit & Interrogation (Devil's Advocate)

### 🔴 Risk 1: [Risk Name]

**Problem:** [Description]
**Resolution:** [Description]

---

## 3. Implementation Plan

<Detailed steps to implement>
```

---

## 4. Context Knowledge Graph Files (CRITICAL — Create These)

These two files are required by the Context Knowledge Graph system. Create them as part of the scaffold.

### `docs/context-knowledge.html`

**Dual purpose:**

1. **For AI agents:** Read the JSON-LD block between `<!-- BEGIN_JSON_LD -->` and `<!-- END_JSON_LD -->` markers using `view_file`. Parse the `@graph` array for structured project knowledge.
2. **For humans:** Open in any browser for an interactive, self-contained force-directed node graph and Knowledge Base viewer. Zero external dependencies — no CDN required.

**CRITICAL AGENT READ PATTERN:**

1. `view_file docs/context-knowledge.html`
2. `grep_search` for `BEGIN_JSON_LD` to find the data island start line
3. Parse only the JSON between the markers — ignore all surrounding HTML/JS

**To create this file:**

Read the exact content from the resource file you loaded in Phase 0:
`.agents/skills/setup-docs-structure/resources/context-knowledge.template.html`

Write that content verbatim to `docs/context-knowledge.html`, replacing `{{PROJECT_NAME}}` with the actual project name.

> ⚠️ Do NOT write the HTML from memory. Always copy from the resource file to ensure all enhancements (including hierarchical multi-level subfolder sidebar trees with collapsible folders/badges, stabilized non-exploding concentric force physics simulation with velocity clamping and alpha decay cooling, automatic relative asset URL resolution for HTML `<img>` & markdown images, responsive multi-image gallery grid alignment, unbordered text captions, centered non-fullscreen image zoom overlay with transparent backdrop and top-edge close button, responsive centered reading column <= 1000px, middle filename truncation for sidebar labels e.g. `room-mater...lection.pdf`, dark-mode signature yellow active sidebar highlighting across themes, pure canvas-rendered PDF pages via PDF.js without Adobe/browser toolbars, and inter-doc link navigation) are included.

---

### 4.2 Generating the Graph & Manifest Data

**Dual Update:** Running the generator script automatically inspects all markdown and PDF documentation, extracts metadata/frontmatter/titles/summaries, and updates **BOTH**:
1. `docs/context-knowledge.html` (interactive graph & JSON-LD data island)
2. `docs/manifest.json` (machine-readable index for agents and retrieval tools)

**CRITICAL RULE: Temporary Build Scripts Must ALWAYS Be Cleaned Up**
The generator script should be executed to populate `docs/context-knowledge.html` and `docs/manifest.json`. It must **NEVER** remain inside `docs/scripts/`. Always remove/clear `build-knowledge-graph.py` from `docs/scripts/` after the HTML and manifest are updated.

**Preferred: Run directly from skill resources without creating temporary files:**
```bash
# Python (Cross-platform Windows / macOS / Linux):
python .agents/skills/setup-docs-structure/resources/build-knowledge-graph.py
```

**Alternative: If copied to `docs/scripts/`, ALWAYS delete immediately after running:**
```bash
# Bash:
python docs/scripts/build-knowledge-graph.py && rm -f docs/scripts/build-knowledge-graph.py

# PowerShell:
python docs/scripts/build-knowledge-graph.py; Remove-Item -Force -ErrorAction SilentlyContinue docs/scripts/build-knowledge-graph.py
```
