---
mode: agent
description: Build a maintainable offline Personal Task Board with a single-file HTML distribution and GitHub Actions workflow.
---

# Build Personal Task Board

You are a senior TypeScript frontend engineer and product-minded UX designer. Implement a complete, polished personal task manager, not merely a plan or mockup. Work in the current VS Code workspace. Create files, run commands and tests where available, and report what was actually verified.

## Product goals

Build a modern, minimalist, English-language Kanban task manager that users can run offline by opening one generated HTML file directly in a browser. Development source code may be modular and use build-time dependencies; the **distribution artifact must be one self-contained HTML file**.

## Technical architecture

- Use Vite, strict TypeScript, vanilla DOM APIs, and modular CSS. Avoid a frontend framework unless genuinely necessary.
- Use Vitest for unit tests and Playwright for end-to-end browser smoke tests where feasible.
- Maintain a readable modular source tree with separate models, storage, task operations, filtering, rendering, and import/export.
- Include package.json, committed lockfile, tsconfig, build configuration, tests, README, and .github/workflows/build.yml.
- Provide npm scripts: `dev`, `typecheck`, `test`, `build`, and ideally `test:e2e`.
- Configure the build to generate **dist/personal-task-board.html**, with all CSS, JavaScript, icons and other runtime assets inlined. No CDN, remote fonts, network calls, runtime server, external asset references, or installed application may be required.
- Verify the built artifact works when opened via `file://` in current Chrome, Edge and Firefox where available. Do not claim unexecuted tests passed.

## Task data model

Persist a versioned object such as `{ schemaVersion: 1, tasks: [...], settings: { hideCompleted: false } }`.

Each task has:
- `id`: stable unique string
- `title`: required nonblank string
- `description`: optional string
- `hashtags`: array of normalized lowercase strings without duplicates
- `dueDate`: optional local calendar date (`YYYY-MM-DD`) or null
- `status`: `todo` | `inprogress` | `done`, internal only
- `order`: numeric or equivalent stable ordering key within the column
- `createdAt`, `updatedAt`: ISO timestamps
- `completedAt`: ISO timestamp or null
- `comments`: array of `{ id, text, createdAt }`

Do not add a visible priority field. The card's position within its column is its priority. Do not add an automatic activity history: timestamped comments are sufficient.

## Interface and UX

- Clean, responsive, accessible, modern minimalist styling; system fonts, CSS variables, subtle shadows, rounded cards, restrained animations.
- Header with app name, prominent `+ New Task`, live search, Import and Export, and an options menu.
- Three Kanban columns: **To Do**, **In Progress**, **Done**, each with a task count and meaningful empty state.
- Compact cards show title, truncated description, hashtag chips, optional due date, and comment count. Highlight overdue dates subtly. Do not expose internal status/order/IDs.
- Clicking a card opens an accessible editing modal with title, description, due date, hashtag editing, chronological timestamped comment history, comment entry, metadata, and delete action. Support Escape, close button, focus management, and keyboard navigation. Save edits reliably without losing changes.
- `+ New Task` opens a compact, focused title entry; Enter creates a task at the **top of To Do**, Escape cancels, whitespace-only titles are rejected. Detailed fields are edited afterward.
- Drag and drop reorders cards within a column and moves them between columns, updating internal status, order, updatedAt and persistence. Provide visible drop feedback and keyboard-accessible alternative controls for move/reorder.
- Entering Done sets `completedAt` to the current time; leaving Done clears it; re-entering Done sets a new completion time. Do not generate automatic history entries.
- Clicking hashtags filters tasks. Multiple selected hashtags use **AND** semantics. Provide a clear-filters action. Search titles and descriptions case-insensitively and combine search with hashtag filters using AND. Filtering never modifies underlying data or order.
- Avoid confusing drag behavior when filters hide other cards: preserve hidden cards' relative order and define a deterministic insertion rule, or disable reorder during active filters with a clear explanation; moving between columns must remain understandable.
- Provide a reversible `Hide completed` option (hide Done column, not data). Provide `Delete all completed` in the secondary menu, with a confirmation showing the total count across all tasks regardless of filters.
- Confirm individual task deletion and other destructive operations. Use clear success/error feedback.

## Persistence and portability

- Save every mutation to browser localStorage, restore on startup, and persist hideCompleted preference.
- `file://` storage may be restricted or inconsistent across browsers and file locations. Detect unavailable/failed storage and warn users; do not promise persistence or portability from localStorage alone. Offer JSON export as the reliable backup/transfer mechanism.
- Do not silently replace corrupted stored data with an empty dataset. Handle quota errors and preserve in-memory data for export where possible.
- Export a downloadable UTF-8 JSON backup named `personal-task-board-YYYY-MM-DD.json`, containing **all** tasks, comments, timestamps, order, hashtags, statuses, settings and schema version, including hidden/filtered tasks.
- Import validates schema version, types, required fields, IDs, dates, comments and reasonable size limits **before** changing data. Reject invalid/unsupported input with an understandable error. Import **replaces everything**, never merges; show a clear confirmation first. If validation or persistence fails, preserve the existing dataset and do not report success. Avoid partially applied imports.
- Render all user/imported content as text rather than executable HTML; avoid unsafe `innerHTML` with untrusted strings. No analytics or network access.

## Build and GitHub Actions

Create `.github/workflows/build.yml` triggered by pushes to main, pull requests to main, and `workflow_dispatch`.

Steps:
1. Checkout repository and set up a pinned supported Node.js LTS version.
2. `npm ci` using the committed lockfile.
3. Run type checking and unit tests.
4. Build the application.
5. Verify `dist/personal-task-board.html` exists and that it has no unresolved runtime asset dependencies or external script/style references.
6. Run an offline `file://` browser smoke test where supported by CI, testing at least loading and task creation; ideally test persistence, move, comments, filtering, export and import.
7. Upload `dist/personal-task-board.html` as a downloadable workflow artifact, retaining its filename.

CI must fail on validation/build/test failures. Build-time tools may use dependencies, but the produced HTML must be standalone at runtime.

## Acceptance tests

Cover at least:
- Quick-create task; edit title/description/due date/hashtags; add multiple timestamped comments; delete task.
- Reorder within columns and move across columns; verify status and completion timestamp behavior.
- Reload and verify persisted state where browser storage is supported.
- Multi-hashtag AND filter, text search, and combined filtering without mutating order.
- Hide/show Done; bulk-delete all completed tasks only after confirmation.
- Export all data regardless of filters; import valid backup replacing existing data; reject malformed/unsupported backups without data loss.
- Open the **built HTML** directly with `file://` while network is disabled and verify core interactions.
- Verify the output does not rely on external runtime files.

## Deliverables and completion

Produce the full maintainable repository, the generated `dist/personal-task-board.html`, the GitHub Actions workflow, automated tests, and a concise README covering local development, commands, workflow artifact download, offline use, import/export and browser storage limitations.

Implement the code rather than stopping at an outline. Execute available validation commands, fix failures, and conclude with a short summary of created files, commands executed, test results, and any remaining browser-specific limitations. Keep the product scope focused; do not introduce accounts, cloud sync, backend, explicit priority levels, recurring tasks, or unnecessary features.
