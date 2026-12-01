# Design — 001 Task board on the home page

## Decisions

- The Task API is only called from the server: `lib/tasks/api.ts` is the one module that knows `TASK_API_URL`, reads it from `process.env` at call time and uses the global `fetch`. The page (a dynamic Server Component) loads the list through it; the form submits through a server action (`app/_actions/create-task.ts`) that calls it. This follows the spec's "Notes for this repo": the URL is cluster-internal and never `NEXT_PUBLIC_*`. A server action instead of an app route: no public HTTP endpoint of our own to design, secure and test, and the client keeps the list in state, so no revalidation is needed.
- Title validation is one pure function (`lib/tasks/validation.ts`) used by the form before sending (AC-001.5), by the server action as a second check (so an invalid title never reaches the API, even from a hand-crafted action call), and by the contract adapter. Lengths count after trimming on both sides, as the contract's rules do.
- The form sends the title trimmed (`"Write report"` stays `"Write report"`); the API trims anyway, so the stored value is the same.
- Every outcome of a Task API call is a discriminated union, never a thrown error, so the page and the form handle "failed" as an ordinary state (AC-001.7, AC-001.8) and `app/error.tsx` stays the boundary for real bugs only.
- 5 s total per call through `AbortSignal.timeout(5000)` covering connect, headers and body; no retry on either call (POST must never be retried: a retry could create the task twice).
- `/api/health` and `/api/ready` stay unchanged and never call the Task API (AC-001.7): readiness of this UI must not depend on the API, or an API outage would take the board, and its error message, off the Service.
- The starter page's `FeatureCard` and icons are deleted with the starter content: coverage counts every file under `app/`, and unused components would only lower it.
- The UX's "names are suggestions" are adopted: `TaskBoard` (client, form plus list), `TaskItem` (one row), the server `page.tsx`.
- No ADR: the server-only client plus server action pattern is prescribed by the system plan's notes for this repo; nothing here outlives the feature beyond that.

## Modules

| Module | Responsibility | New / changed |
|---|---|---|
| `lib/tasks/types.ts` | `Task`, `NewTask`, `FieldErrors`, result unions | new |
| `lib/tasks/validation.ts` | `validateNewTask`, message texts | new |
| `lib/tasks/api.ts` | `listTasks`, `createTask`: fetch, timeout, response mapping, logging | new |
| `app/_actions/create-task.ts` | `"use server"` action `createTaskAction` | new |
| `app/_components/task-board.tsx` | `"use client"` form + list state, focus, live region | new |
| `app/_components/task-item.tsx` | one list row | new |
| `app/page.tsx` | dynamic Server Component: loads tasks, renders board or load error | changed (starter content removed) |
| `app/globals.css` | `--danger` token (light/dark), field, message, list styles | changed |
| `app/_components/feature-card.tsx`, `app/_components/icons.tsx` | starter-only | deleted |
| `tests/contract/adapter.ts` | wires the contract check to `validateNewTask` and `TaskBoard` | changed |
| `docs/env-vars.md` | documents `TASK_API_URL` | changed |

## Contract

### Upstream (Task API, from the spec, binding)

Unchanged from the spec's System context: `GET /tasks`, `POST /tasks` at `TASK_API_URL`, the 422 body `{"detail": [{"loc": [...], "msg": str, "type": str}]}`, 5 s timeouts, no retry.

### Configuration

| Variable | Default | Read by |
|---|---|---|
| `TASK_API_URL` | `http://localhost:8080` | `lib/tasks/api.ts`, at every call (not at import), trailing `/` stripped |

### Types (`lib/tasks/types.ts`)

```ts
export interface Task { id: string; title: string; due_date: string | null; created_at: string }
export interface NewTask { title: string; due_date: string | null }
export type TaskField = "title" | "due_date";
export type FieldMessages = Partial<Record<TaskField, string[]>>;

export type ListResult = { ok: true; tasks: Task[] } | { ok: false };
export type CreateResult =
  | { kind: "created"; task: Task }
  | { kind: "invalid"; fields: FieldMessages }   // 422 with at least one item at title or due_date
  | { kind: "failed" };                           // anything else
```

### Validation (`lib/tasks/validation.ts`)

```ts
export const TITLE_MAX = 200;
export const MSG_TITLE_EMPTY = "Enter a title.";
export const MSG_TITLE_TOO_LONG = "The title can have at most 200 characters.";
/** body: any object; returns {} when valid, else one message per invalid field. */
export function validateNewTask(body: Record<string, unknown>): Partial<Record<TaskField, string>>;
```

| `body.title` | Result |
|---|---|
| missing, not a string, `""`, whitespace only | `{ title: MSG_TITLE_EMPTY }` |
| trimmed length > 200 | `{ title: MSG_TITLE_TOO_LONG }` |
| trimmed length 1..200 | `{}` |

`due_date` is not validated (the date input only produces `YYYY-MM-DD` or empty).

### Task API client (`lib/tasks/api.ts`)

```ts
export const TASK_API_TIMEOUT_MS = 5000;
export async function listTasks(): Promise<ListResult>;
export async function createTask(input: NewTask): Promise<CreateResult>;
```

`listTasks`: `GET ${TASK_API_URL}/tasks`, `cache: "no-store"`. `{ok: true, tasks}` only for status 200 with a JSON array body (tasks in the order received, AC-001.1); every other status, non-JSON or non-array body, network error or timeout gives `{ok: false}` (AC-001.7).

`createTask`: `POST ${TASK_API_URL}/tasks`, header `Content-Type: application/json`, body exactly `{"title": <input.title>, "due_date": <input.due_date>}` (`null` when no date, AC-001.4).

| Response | Result |
|---|---|
| 201 with a JSON object | `{kind: "created", task}` (AC-001.3) |
| 422 with `detail` an array | each item's field = last element of `loc` when `loc` is an array, else `String(loc)`; items at `title` / `due_date` are collected in order into `fields[field]` as their `msg` (AC-001.6). When no item maps to one of the two fields: `{kind: "failed"}` |
| any other status, non-JSON body, network error, timeout | `{kind: "failed"}` (AC-001.8) |

On every `{ok: false}` / `{kind: "failed"}` it logs one line: `logger.warn("task api call failed", { method, path: "/tasks", status })` with `status` the HTTP status or `"timeout"` / `"network"` / `"invalid_body"`; never the request body.

### Server action (`app/_actions/create-task.ts`)

```ts
"use server";
export async function createTaskAction(input: NewTask): Promise<CreateResult>;
```

Re-runs `validateNewTask`; when invalid returns `{kind: "invalid", fields: {title: [message]}}` without calling the API. Else calls `createTask({ title: input.title.trim(), due_date: input.due_date || null })`.

### UI (`app/page.tsx`, `TaskBoard`, `TaskItem`)

`app/page.tsx`: `export const dynamic = "force-dynamic"`; `export default async function HomePage()`. Always renders `<main id="main-content">` with h1 "Task board" and the subline "Tasks are listed oldest first.". On `{ok: true}` renders `<TaskBoard initialTasks={tasks} />`; on `{ok: false}` renders only section "Tasks" (h2 id `tasks-heading`) containing `<p role="alert">Tasks could not be loaded. Please try again later.</p>` (no form, UX note 1). The page request answers 200 in both cases.

`TaskBoard({ initialTasks }: { initialTasks: Task[] })` (`"use client"`), the stable hooks testers may query:

| Element | Accessible name / id | Notes |
|---|---|---|
| section "Add a task" | h2 "Add a task" | form has `noValidate` |
| title input | label "Title", id `task-title` | no `maxLength`, no `required`; `aria-invalid="true"` and `aria-describedby="task-title-error"` while a message shows |
| title message | id `task-title-error` | text = the message(s), one per line (one element per message inside it); warning icon `aria-hidden` |
| due date input | label "Due date (optional)", id `task-due-date`, `type="date"` | same pattern with `task-due-date-error` |
| form message | id `task-form-error`, `role="alert"` | "The task could not be saved. Please try again." on `failed` or when the action call itself throws |
| submit | button "Add task" | while pending: text "Adding…", `disabled`, `aria-busy="true"` |
| live region | visually hidden, `aria-live="polite"` | "Task added: <title>" after success |
| section "Tasks" | h2 "Tasks", id `tasks-heading` | `<ol aria-labelledby="tasks-heading">` of `TaskItem`, or the text "No tasks yet" when the list is empty |

`TaskItem({ task }: { task: Task })`: `<li>` with the title, then `Due <time dateTime={due_date}>{due_date}</time>` or "No due date".

Submit flow (pseudocode):

```
onSubmit(e): e.preventDefault(); clear all messages
  errs = validateNewTask({title, due_date})
  if errs.title: show it at title; focus title; return            # AC-001.5, no action call
  pending = true
  try   r = await createTaskAction({title, due_date: due_date || null})
  catch r = {kind: "failed"}
  pending = false
  created -> tasks = [...tasks, r.task]; clear both fields; focus title; announce   # AC-001.3/.4
  invalid -> show r.fields; keep values; focus first field with a message           # AC-001.6
  failed  -> show form message; keep values                                          # AC-001.8
```

### Test seams

- Unit and acceptance tests (Vitest, jsdom) set `process.env.TASK_API_URL` and stub `globalThis.fetch`; importing `createTaskAction` in jsdom runs it as a plain function, so rendering `TaskBoard` and submitting drives the whole path to `fetch`. The page is tested by `render(await HomePage())`.
- Contract adapter: `base` = `{ title: "Write report", due_date: null }`; `validate` = `validateNewTask`; `showResponse` stubs `fetch` with the given status and JSON body, renders `<TaskBoard initialTasks={[]} />`, fills the title "Write report", submits, waits for the button to read "Add task" again, and returns `{ fields: { title?: text of #task-title-error, due_date?: text of #task-due-date-error }, form: text of #task-form-error or undefined }` (only non-empty entries).

## Data

None in this repo (tasks live in the Task API).
