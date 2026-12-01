---
spec_id: 001-task-board-on-the-home-page
shape: web-nextjs
spec_hash: 0b4bc851832a
summary: Server-rendered task board on / that lists tasks from the Task API and creates them through a server action
tasks:
  - id: t1
    title: Add task types and title validation
    files: [lib/tasks/types.ts, lib/tasks/validation.ts]
    covers: [AC-001.5]
    parallel_safe: true
    depends_on: []
    done: true
  - id: t2
    title: Add the server-side Task API client and document TASK_API_URL
    files: [lib/tasks/api.ts, docs/env-vars.md]
    covers: [AC-001.3, AC-001.4, AC-001.6, AC-001.7, AC-001.8]
    parallel_safe: true
    depends_on: []
    done: true
  - id: t3
    title: Add the TaskBoard form and list, the create-task server action and the contract adapter
    files: [app/_actions/create-task.ts, app/_components/task-board.tsx, app/_components/task-item.tsx, app/globals.css, tests/contract/adapter.ts]
    covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.8]
    parallel_safe: true
    depends_on: [t1, t2]
    done: true
  - id: t4
    title: Replace the starter home page with the dynamic task board page
    files: [app/page.tsx, app/_components/feature-card.tsx, app/_components/icons.tsx, tests/page.test.tsx, e2e/home.spec.ts, e2e/smoke.spec.ts]
    covers: [AC-001.1, AC-001.2, AC-001.7]
    parallel_safe: true
    depends_on: [t2, t3]
    done: true
---

# Plan — 001 Task board on the home page

Design: [design.md](design.md). UX: [ux.md](ux.md). Levels: t1, t2 → t3 → t4.

## t1 — Add task types and title validation

**Files:** lib/tasks/types.ts, lib/tasks/validation.ts
**Covers:** AC-001.5
**Goal:** the shared types and the one pure title check that the form, the server action and the contract adapter all use.

**Implementation notes:**
- `types.ts`: `Task`, `NewTask`, `TaskField`, `FieldMessages`, `ListResult`, `CreateResult` exactly as in design.md "Types".
- `validation.ts`: `TITLE_MAX`, `MSG_TITLE_EMPTY`, `MSG_TITLE_TOO_LONG`, `validateNewTask(body)` per the design's table; a missing or non-string title is "empty".
- Lengths count after `trim()` on both sides; no `due_date` check.
- No React, no Node APIs: the module is imported by client code.

**Done when:** the AC-001.5 validation tests and the contract check's validation cases (`missing`, `string_too_short`, `string_too_long`) pass once the adapter is wired (t3); `devbox run typecheck` is clean.

## t2 — Add the server-side Task API client and document TASK_API_URL

**Files:** lib/tasks/api.ts, docs/env-vars.md
**Covers:** AC-001.3, AC-001.4, AC-001.6, AC-001.7, AC-001.8
**Goal:** the only module that talks to the Task API, mapping every response, error and timeout to the result unions of design.md.

**Implementation notes:**
- Read `process.env.TASK_API_URL` per call (default `http://localhost:8080`, trailing `/` stripped); use the global `fetch` (the test seam).
- `listTasks`: `GET /tasks`, `cache: "no-store"`, `signal: AbortSignal.timeout(TASK_API_TIMEOUT_MS)`; ok only for 200 + JSON array; keep the API's order.
- `createTask`: `POST /tasks`, `Content-Type: application/json`, body exactly `{title, due_date}` with `due_date: null` when empty; same timeout; never retried.
- 422 mapping: field = last element of `loc` (array) or `String(loc)`; collect `msg` per `title` / `due_date` in order; nothing mappable gives `failed`.
- Body parsing failures (non-JSON, wrong shape) count as `failed` / `{ok: false}`; the timeout covers reading the body too.
- Log each failure with `logger.warn("task api call failed", { method, path: "/tasks", status })`, `status` being the HTTP status or `"timeout"`, `"network"`, `"invalid_body"`; never log the request body.
- No `NEXT_PUBLIC_*`; do not import this module from client components (the server action does).
- `docs/env-vars.md`: new section "Task API" with `TASK_API_URL` (default `http://localhost:8080`, deployed value from the gitops repo, server-only, cluster-internal).

**Done when:** the acceptance tests of the covered criteria that exercise the client with a stubbed `fetch` pass (request URL, method, body; 201, 422, 503, other status, non-JSON, network error, timeout); typecheck clean.

## t3 — Add the TaskBoard form and list, the create-task server action and the contract adapter

**Files:** app/_actions/create-task.ts, app/_components/task-board.tsx, app/_components/task-item.tsx, app/globals.css, tests/contract/adapter.ts
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.8
**Goal:** the interactive board: a form that validates, submits through a server action and appends the created task without a reload, plus the list rendering, styled per ux.md.

**Implementation notes:**
- `create-task.ts` (`"use server"`): `createTaskAction(input)` re-validates with `validateNewTask` (invalid gives `{kind: "invalid", fields: {title: [msg]}}`, no API call), else `createTask({title: trimmed, due_date: due_date || null})`.
- `task-item.tsx`: `<li>` with bold, wrapping title; `Due <time dateTime>YYYY-MM-DD</time>` or "No due date", both muted.
- `task-board.tsx` (`"use client"`): state for tasks (from `initialTasks`), both values, field messages, form message, pending; the submit flow of design.md; ids, labels, `aria-*` and texts exactly as the design's UI table.
- Clear all messages at the start of each submit; on success clear fields, focus Title, announce "Task added: <title>" in the polite live region; on 422 focus the first field with a message; on failure keep focus on the button, show the `role="alert"` form message.
- Wrap the action call in try/catch: a thrown call is `failed`.
- Empty list shows "No tasks yet" in the Tasks section; it disappears once a task is added.
- `globals.css`: `--danger` in light and dark (at least 4.5:1 on `--surface`), field label/input/message styles (2px danger border when invalid), list rows in one bordered surface split by 1px `--border`, side-by-side fields from 40rem, visually-hidden utility; reuse existing tokens and classes.
- `tests/contract/adapter.ts`: wire `base`, `validate`, `showResponse` as described in design.md "Test seams".

**Done when:** the acceptance tests rendering `TaskBoard` for the covered criteria pass, and `tests/contract.test.ts` passes all its cases (validation, the three `response` cases, `POST /tasks:unlisted`); lint and typecheck clean.

## t4 — Replace the starter home page with the dynamic task board page

**Files:** app/page.tsx, app/_components/feature-card.tsx, app/_components/icons.tsx, tests/page.test.tsx, e2e/home.spec.ts, e2e/smoke.spec.ts
**Covers:** AC-001.1, AC-001.2, AC-001.7
**Goal:** `/` loads the tasks on the server per request and renders the board, or the load error message instead of the list; the starter content and its components are gone.

**Implementation notes:**
- `page.tsx`: `export const dynamic = "force-dynamic"`; async Server Component calling `listTasks()`; `<main id="main-content">`, h1 "Task board", subline "Tasks are listed oldest first." (`.section-head`, `.section-title`, `.section-sub`).
- `{ok: true}` renders `<TaskBoard initialTasks={tasks} />`; `{ok: false}` renders only the "Tasks" section with `<p role="alert">Tasks could not be loaded. Please try again later.</p>`, no form; never throws, so the page answers 200.
- Delete `feature-card.tsx` and `icons.tsx` (no longer used; they would lower coverage).
- `tests/page.test.tsx`: replace the starter assertions with page-level unit tests (`render(await HomePage())` with stubbed `fetch`): main landmark id, single h1 "Task board", board vs. load-error branch.
- `e2e/home.spec.ts`: replace the starter heading and "Check health" link checks with h1 "Task board" and a direct `request.get("/api/health")` check; keep the 404 and phone-width tests. The e2e app runs without a Task API, so expect the load error state there.
- `e2e/smoke.spec.ts`: keep the read-only root check, add a read-only `@smoke` check that `/` shows h2 "Tasks" and not the load error text (proves the API wiring in every environment), and a `@smoke @writes` test that creates `smoke-<uuid>` and sees it in the list (dev only).
- Leave `/api/health` and `/api/ready` unchanged: they must not call the Task API (AC-001.7).

**Done when:** the acceptance tests of AC-001.1, AC-001.2 and AC-001.7 pass (including `/api/health` and `/api/ready` answering 200 with the API unreachable), `devbox run ci` passes with coverage at or above 80%, and `devbox run e2e` passes.
