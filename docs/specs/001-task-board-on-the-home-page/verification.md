# Verification — 001 Task board on the home page

**Result:** pass
**Commit:** 1e49171 · **Base:** 0565711 · **Trace:** 8/8 criteria named by tests

| Criterion | Verdict | Tests | Implementation | Notes |
|---|---|---|---|---|
| AC-001.1 | met | `tests/page.test.tsx::AC-001.1 lists the tasks in API order with due dates or 'No due date'`, `::AC-001.1 the starter page content is gone` | `app/page.tsx:8-17`, `lib/tasks/api.ts:60-75`, `app/_components/task-item.tsx:5-19`, `app/_components/task-board.tsx:165-173` | The fixture order (Zebra, Apple, Mango) is neither alphabetical nor by date, so the test proves the API order is kept. It checks `YYYY-MM-DD` and "No due date" per row, and that the hero, "What's included", "Get started" and "Check health" are gone. |
| AC-001.2 | met | `tests/page.test.tsx::AC-001.2 shows 'No tasks yet' and the form when the API answers []` | `app/_components/task-board.tsx:102-158,165-166` | Checks the title field, the `type="date"` due date field and the "Add task" button. |
| AC-001.3 | met | `tests/task-board.test.tsx::AC-001.3 sends POST /tasks with title and due date ...`, `::AC-001.3 appends the new task after the existing ones` | `app/_actions/create-task.ts:13-17`, `lib/tasks/api.ts:25-37,90-100`, `app/_components/task-board.tsx:72-83` | Asserts the URL `${TASK_API_URL}/tasks`, the exact body `{"title":"Write report","due_date":"2026-12-24"}` and the JSON content type. The list shows the *returned* task (server values differ from the input), and both fields are cleared. The list update is client state, so there is no reload. |
| AC-001.4 | met | `tests/task-board.test.tsx::AC-001.4 sends due_date null for an empty date and shows 'No due date'` | `app/_components/task-board.tsx:72`, `app/_actions/create-task.ts:16`, `app/_components/task-item.tsx:10-16` | |
| AC-001.5 | met | `tests/task-board.test.tsx::AC-001.5 shows a message at the title field ...` (empty, whitespace, 201 chars, 201 after trim), `::AC-001.5 accepts a title of exactly 200 characters` | `lib/tasks/validation.ts:8-15`, `app/_components/task-board.tsx:62-67,115-118`, `app/_actions/create-task.ts:14-15` | Asserts a non-empty message linked through `aria-describedby`, that both values are kept, and that no POST is sent. The 200-character boundary passes, trimmed. |
| AC-001.6 | met | `tests/task-board.test.tsx::AC-001.6 shows each msg at the field its loc ends with ...`, `::AC-001.6 accepts loc given as the plain field name` | `lib/tasks/api.ts:77-88,101-106`, `app/_components/task-board.tsx:84-86,118,134` | Covers several messages per field, title and due_date, values kept, no task added and no save error. |
| AC-001.7 | met | `tests/page.test.tsx::AC-001.7 shows the load error instead of the list on ...` (connection error, timeout, 503, 500, 404, non-array 200), `::AC-001.7 gives the API call a 5 second abort signal` | `lib/tasks/api.ts:25-54,60-75`, `app/page.tsx:18-24`, `app/api/health/route.ts`, `app/api/ready/route.ts:6-8` (unchanged) | Asserts the exact text, no list and no "No tasks yet". `health()` and `ready()` answer 200 and make no extra fetch. A spy confirms `AbortSignal.timeout(5000)`. |
| AC-001.8 | met | `tests/task-board.test.tsx::AC-001.8 shows the save error and keeps title and due date on ...` (connection error, timeout, 503, 500, 200, non-JSON 502, unmappable 422), `::AC-001.8 gives the POST a 5 second abort signal` | `lib/tasks/api.ts:90-109`, `app/_components/task-board.tsx:73-75,87-89,137-143` | Asserts the exact text, both values kept, no task added, and exactly one POST (no retry). |

## Non-goals

The spec lists no non-goals. No code goes beyond the criteria. `app/layout.tsx` (header, skip link, footer, navigation) is unchanged, and no test makes a page-wide assertion about template-owned layout. The probes `/api/health` and `/api/ready` are unchanged and never call the Task API. `TASK_API_URL` is server-only (`lib/tasks/api.ts:10`), and no `NEXT_PUBLIC_*` was added. ✔

## Deviations from the plan

- `tests/task-board.test.tsx` and `tests/task-helpers.ts` changed but are in no task's `files`. They are the acceptance tests and helpers from the red phase. Acceptable.
- `contract/001-persistent-tasks-and-web-task-board.json` is in no task's `files`. `/component:spec --from-plan` writes it. Acceptable.
- `docs/backlog.md` is in no task's `files`. `cplat spec index` regenerates the table. Acceptable.
- All tasks t1 to t4 are `done: true`. Every screen and state in `ux.md` (S1: page loading, submit loading, list, empty, task added, title invalid, title too long, 422, save failed, load failed with the form hidden) is present in `app/page.tsx` and `app/_components/task-board.tsx`. ✔
- Minor: `lib/tasks/api.ts:29` also passes `cache: "no-store"` on the POST, which the design names only for the GET. This is harmless. Acceptable.

## Contract

The build matches `design.md`. It uses the types, validation messages, the client result unions, 422 mapping (the last element of `loc`, or `String(loc)`), 5 s timeouts, no retry, and failure logging without the request body (`lib/tasks/api.ts:14-16`). `tests/contract/adapter.ts` is wired as the design's "Test seams" describe (`base`, `validate` = `validateNewTask`, `showResponse` reads `#task-title-error`, `#task-due-date-error` and `#task-form-error`). ✔

## Smoke tests

`e2e/smoke.spec.ts` has a read-only `@smoke` check: h2 "Tasks" is visible and the load error text is absent. That check fails both without the feature and in the load-error state. A `@smoke @writes` test creates `smoke-<uuid>` and finds it in the list. No smoke test can pass without the feature.

## Test review

The test review raised 3 findings, and none is unresolved.

## Mutation check (report only)

Skipped: no mutation check for shape web-nextjs yet.
