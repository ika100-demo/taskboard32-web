---
spec_id: 001-task-board-on-the-home-page
title: Task board on the home page
status: done
priority: P1
shape: web-nextjs
parent: ika100-demo/taskboard32-gitops:001-persistent-tasks-and-web-task-board
---

# 001 — Task board on the home page

## Problem

The Task API keeps tasks only in its memory: every restart or redeploy of the API loses all tasks, so nobody can rely on it to record work. People also have no way to use the system except by calling the API directly; the Task board web UI still shows only its starter page. This spec makes tasks survive restarts by keeping them in a Postgres database, a new resource of the system, and lets people see and create tasks in the web UI.

## System context

Slice of the system plan `001-persistent-tasks-and-web-task-board` in `ika100-demo/taskboard32-gitops` for `taskboard32-web` (web-nextjs). The system criteria and the contract below are binding: every criterion of this spec implements one of them and names it: `(system AC-<NNN>.<n>)`.

### System criteria

- **AC-001.3** Given tasks exist, when a person opens the task board (the web UI's home page `/`), then the page lists every task returned by the API, oldest first, each showing its title and its due date as `YYYY-MM-DD`, or the text "No due date" when it has none.
- **AC-001.4** Given no task exists, when a person opens the task board, then the page shows the text "No tasks yet" and the form to create a task.
- **AC-001.5** Given the task board is open, when a person enters the title "Write report" and the due date 2026-12-24 in the form and submits it, then the task appears in the list with that title and due date without the person reloading the page, the form is cleared, and `GET /tasks` on the API returns the task.
- **AC-001.6** Given the task board is open, when a person submits the form with an empty or whitespace-only title, or a title longer than 200 characters, then the page shows a message at the title field, keeps the entered values, and no task is created.
- **AC-001.7** Given the Task API is unreachable or answers with an error, when a person opens the task board, then the page shows "Tasks could not be loaded. Please try again later." instead of the list, and the web UI's own health check `/api/health` still answers `200`.
- **AC-001.8** Given the Task API is unreachable or answers with an error other than a validation error, when a person submits a valid task from the form, then the page shows "The task could not be saved. Please try again." and keeps the entered title and due date in the form.

### Contract

Provider: `taskboard32-api`. Consumer: `taskboard32-web`, from its server, at the base URL `TASK_API_URL` (dev: `http://taskboard32-api`). No authentication. JSON in and out (`Content-Type: application/json`).

**Task** object: `id` string (UUID), `title` string (trimmed, 1 to 200 characters), `due_date` string `YYYY-MM-DD` or `null`, `created_at` string, ISO 8601 UTC timestamp. Values are identical on creation, in every later list and after any restart.

| Call | Request | Responses |
|---|---|---|
| `GET /tasks` | none | `200` JSON array of every Task, oldest first (by creation), no pagination; `[]` when none exists. `503` `{"detail": "Task storage is unavailable"}` when the database cannot be reached. |
| `POST /tasks` | `{"title": string, "due_date": "YYYY-MM-DD" or null}`; `due_date` may be omitted (= `null`); unknown fields are ignored; past dates are accepted (A5) | `201` the created Task. `422` validation error (see Errors). `503` `{"detail": "Task storage is unavailable"}` when the database cannot be reached; no task is created. |
| `GET /health` | none | `200` `{"status": "ok"}` whenever the process runs, database or not. |
| `GET /ready` | none | `200` when the database answers a check within 500 ms, else `503`; answers within 1 s (the Kubernetes probe timeout). |

The web UI's own probes `/api/health` and `/api/ready` never call the Task API. No events.

### Rules

```yaml
rules:
  - id: missing
    endpoint: POST /tasks
    field: title
    kind: required
    value: true
    provider: taskboard32-api
    consumers: [taskboard32-web]
  - id: string_too_short
    endpoint: POST /tasks
    field: title
    kind: min_length
    value: 1
    provider: taskboard32-api
    consumers: [taskboard32-web]
  - id: string_too_long
    endpoint: POST /tasks
    field: title
    kind: max_length
    value: 200
    provider: taskboard32-api
    consumers: [taskboard32-web]
```

The rule ids are the `type` values FastAPI/pydantic already put into each 422 item, so the API's error body stays exactly as today: a missing `title` answers `type: missing`, an empty one `string_too_short`, one over 200 characters `string_too_long`. Lengths count after trimming leading and trailing whitespace on both sides, so a whitespace-only title is `string_too_short`. A `title` that is not a string also answers 422 at `title`. `due_date` must be a real calendar date `YYYY-MM-DD` or `null` (else 422 at `due_date`, `type: value_error`); no rule kind expresses that format, the web UI's date input only produces valid dates.

### Errors

```yaml
errors:
  status: 422
  body:
    list: detail
    field: loc
    rule: type
    message: msg
  unlisted:
    message: "The task could not be saved. Please try again."
```

A 422 body is `{"detail": [{"loc": ["body", "title"], "msg": "String should have at least 1 character", "type": "string_too_short", ...}]}`. The field is the last element of `loc` (the web UI also accepts `loc` given as the plain field name, as its contract test sends it), and the board shows each item's `msg` at that field. The 503 body is `{"detail": "Task storage is unavailable"}`.

Any other response of `POST /tasks` (503, 5xx, any status other than 201 and 422, a body that is not JSON, a connection error or a timeout) shows the form message "The task could not be saved. Please try again." and keeps the entered values (AC-001.8). Any response of `GET /tasks` other than 200 with a JSON array, a connection error or a timeout shows "Tasks could not be loaded. Please try again later." instead of the list (AC-001.7). The web UI logs status and path of such a response, never the request body.

### Timeouts

- Web server to `GET /tasks`: 5 s total; no retry; on timeout, connection error or unlisted answer the page renders the load error text and still answers the page request with 200.
- Web server to `POST /tasks`: 5 s total; never retried (a retry could create the task twice); on timeout the save error text is shown, values kept.
- API to Postgres: connect timeout 3 s, statement timeout 4 s, so `POST /tasks` and `GET /tasks` answer 503 within 5 s when the database is down or slow; the connection pool reconnects by itself when the database is back, without a restart.
- API `/ready` database check: 500 ms; `/health` never touches the database.

### Contract rules

Copy: `contract/001-persistent-tasks-and-web-task-board.json`, from plan `001-persistent-tasks-and-web-task-board` at `ika100-demo/taskboard32-gitops@4e19663`. The repo's contract check reads it.

| Rule | Endpoint | Field | Kind | Value | Status | Role |
|---|---|---|---|---|---|---|
| missing | POST /tasks | title | required | True | 422 | consumer |
| string_too_long | POST /tasks | title | max_length | 200 | 422 | consumer |
| string_too_short | POST /tasks | title | min_length | 1 | 422 | consumer |

Errors: status 422; body `detail[]` of objects with `loc`, `type`, `msg`; responses the contract does not list: show "The task could not be saved. Please try again.".

### Provided by the system

The gitops part of this plan wires these for this repo; rely on them, do not ask for them again:

- env `TASK_API_URL=http://taskboard32-api`

### Notes for this repo

TASK_API_URL is cluster-internal and server-only (never NEXT_PUBLIC_*): the page loads tasks on the server per request
(dynamic rendering, no build-time fetch), and the form submits through a server action or an app route that calls the API.
Document TASK_API_URL in docs/env-vars.md (local default http://localhost:8080).

## Stories

<!-- As a <persona>, I want <goal>, so that <benefit>. -->

## Acceptance criteria

- **AC-001.1** Given GET /tasks on the Task API answers 200 with tasks, when a person opens /, then the page lists every task in the order the API returned them, each with its title and its due_date as YYYY-MM-DD, or the text "No due date" when due_date is null, and the starter page content is gone (system AC-001.3)
- **AC-001.2** Given GET /tasks answers 200 with [], when a person opens /, then the page shows the text "No tasks yet" and the form with a title field, an optional due date field and a submit button (system AC-001.4)
- **AC-001.3** Given the task board is open, when a person enters the title "Write report" and the due date 2026-12-24 and submits, then the web server sends POST /tasks with {"title": "Write report", "due_date": "2026-12-24"} to TASK_API_URL, and on 201 the returned task appears in the list without a page reload and the form is cleared (system AC-001.5)
- **AC-001.4** Given the task board is open, when a person submits a title with an empty due date field, then POST /tasks is sent with "due_date": null and the new task shows "No due date" (system AC-001.5)
- **AC-001.5** Given the task board is open, when a person submits an empty or whitespace-only title or one longer than 200 characters after trimming, then the page shows a message at the title field, keeps the entered title and due date, and sends no POST /tasks (system AC-001.6)
- **AC-001.6** Given POST /tasks answers 422 with detail items, when the response arrives, then the page shows the msg of each item at the field its loc ends with (title or due_date), keeps the entered values and adds no task to the list (system AC-001.6)
- **AC-001.7** Given the Task API is unreachable, does not answer within 5 seconds, or answers GET /tasks with any status other than 200, when a person opens /, then the page shows "Tasks could not be loaded. Please try again later." instead of the list, and /api/health and /api/ready still answer 200 (system AC-001.7)
- **AC-001.8** Given the Task API is unreachable, does not answer within 5 seconds, or answers POST /tasks with any status other than 201 or 422, when a person submits a valid task, then the page shows "The task could not be saved. Please try again." and keeps the entered title and due date in the form (system AC-001.8)

## Non-goals

## Assumptions

<!-- Spec 149: decisions taken by default, approved with the spec. One bullet each: - **A1** <the decision> (other option: <…>; affects AC-…). A revised one is struck through (~~…~~), never deleted. -->

## Open questions

<!-- Only what may not be decided by default (spec 149): security or access, money, destroying or migrating data, or a request too ambiguous to build. Approval is refused while any is open. Strike answered ones (~~…~~) and fold the answer into the criteria. -->

<!-- Priority levels (spec 196) for the product-manager's PRIORITY line: P0 an outage, data loss, a security problem, or something that blocks all other work; P1 a normal bug or feature; the fallback when nothing signals urgency; P2 cosmetic, a convenience, or something with an easy workaround. A reason is "P<n>: <phrase>", one of: P0: outage, data loss, security problem, blocks all other work; P1: normal bug or feature; P2: cosmetic, convenience, easy workaround. -->

## Changelog

- 2026-12-01 created from the system plan, with its criteria (spec 147)
- 2026-12-01 approved
- 2026-12-01 building
- 2026-12-01 done
