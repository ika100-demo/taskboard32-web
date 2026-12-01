---
spec_id: 001-task-board-on-the-home-page
spec_hash: 0b4bc851832a
---

# UX — 001 Task board on the home page

The task board replaces the starter content of `/`. It is one page with two parts: a form to add a task, then the list of tasks. The site header (brand, Health, Ready, Metrics), the skip link and the footer from `app/layout.tsx` stay as they are.

## Flows

The spec lists no stories, so the flows follow what a person does on the board.

### F1 See the tasks

1. The person opens `/` (from the address bar or the header's brand link). The server loads the tasks for this request, so the page arrives with the list already filled in. AC-001.1
2. The list shows every task in the order the API returned them (oldest first, newest last). Each task shows its title and either its due date as `YYYY-MM-DD` or "No due date". None of the starter content (hero, "What's included", "Get started") is shown. AC-001.1
3. If the API returns no tasks, the person sees "No tasks yet" where the list would be, with the form above it. AC-001.2

### F2 Add a task with a due date

1. The person tabs or clicks into "Title" and types `Write report`. AC-001.3
2. They pick or type `2026-12-24` in "Due date (optional)". AC-001.3
3. They press "Add task" (or Enter in either field). The button shows "Adding…" and is disabled until the server answers, so the task cannot be sent twice. AC-001.3
4. On success the new task is added to the end of the list without a page reload. If the list showed "No tasks yet", that text is replaced by the list. Both fields are cleared, focus returns to "Title", and a screen reader hears "Task added: Write report". AC-001.3

### F3 Add a task without a due date

1. The person types a title, leaves "Due date (optional)" empty and presses "Add task". AC-001.4
2. The new task appears at the end of the list with "No due date". The form is cleared as in F2 step 4. AC-001.4

### F4 Fix an invalid title (checked before sending)

1. The person presses "Add task" with an empty or whitespace-only title, or a title longer than 200 characters after trimming. AC-001.5
2. Nothing is sent. A message appears directly under "Title" ("Enter a title." or "The title can have at most 200 characters."). Both fields keep what the person entered, and focus moves to "Title". AC-001.5
3. The person corrects the title and submits again. The message clears when the submit succeeds (F2 step 4). AC-001.5

### F5 The server rejects the input (422)

1. The person submits, and the API answers 422 with one or more `detail` items. AC-001.6
2. Each item's `msg` is shown under the field its `loc` ends with: "Title" or "Due date (optional)". Both fields keep what the person entered, no task is added to the list, and focus moves to the first field that has a message. AC-001.6

### F6 Saving fails

1. The person submits a valid task, and the API cannot be reached, takes longer than 5 s, or answers anything other than 201 or 422. AC-001.8
2. Above the "Add task" button the form shows "The task could not be saved. Please try again." Both fields keep what the person entered, and no task is added. AC-001.8
3. The person can press "Add task" again; the message clears when a later submit succeeds. AC-001.8

### F7 Loading fails

1. The person opens `/`, and the API cannot be reached, takes longer than 5 s, or answers anything other than 200. AC-001.7
2. Where the list would be, the page shows "Tasks could not be loaded. Please try again later." The page itself still loads normally (header, heading, footer). AC-001.7
3. To try again, the person reloads the page. There is no retry button, because the message says "later". AC-001.7

## Screens

### S1 Task board: `/` (replaces the starter `app/page.tsx`)

Purpose: see every task and add a new one. AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7, AC-001.8

Elements in order:

1. `<main id="main-content">` (the skip link's target, kept from the starter page).
2. Page head: h1 "Task board", then the subline "Tasks are listed oldest first." in muted text (`.section-head`, `.section-title`, `.section-sub`).
3. Section "Add a task" (h2, `aria-labelledby`), a card (`.card` look without the hover lift) holding the form:
   - "Title": text input, full width. The visible label is above it. It has no `maxlength` attribute (the spec needs titles over 200 characters to reach validation and show the message) and no native `required` (so the page's own message is shown, not the browser's bubble); the form uses `noValidate`. Its field message goes directly below.
   - "Due date (optional)": `type="date"` input, optional. Its field message (from a 422) goes directly below.
   - Form message area (save error), directly above the button, empty and taking no space until it is needed.
   - "Add task" button (`.btn .btn-primary`), `type="submit"`.
   - A visually hidden live region for "Task added: <title>".
4. Section "Tasks" (h2, `aria-labelledby`) with one of these:
   - the list: `<ol>` of tasks in the API's order; each `<li>` shows the title (bold, wraps long words) and below it the due date as `<time dateTime="YYYY-MM-DD">YYYY-MM-DD</time>` prefixed "Due " in muted text, or "No due date" in muted text;
   - "No tasks yet" (empty state);
   - the load error message (see States).

```
+--------------------------------------------------------------+
| [T] taskboard32-web                  Health  Ready  Metrics  |  site header (unchanged)
+--------------------------------------------------------------+
|  Task board                                         (h1)     |
|  Tasks are listed oldest first.                              |
|                                                              |
|  Add a task                                         (h2)     |
|  +--------------------------------------------------------+  |
|  | Title                                                  |  |
|  | [______________________________________________]       |  |
|  | ! Enter a title.                (only when invalid)    |  |
|  | Due date (optional)                                    |  |
|  | [yyyy-mm-dd]                                           |  |
|  | ! The task could not be saved. Please try again.       |  |
|  | [ Add task ]                                           |  |
|  +--------------------------------------------------------+  |
|                                                              |
|  Tasks                                              (h2)     |
|  +--------------------------------------------------------+  |
|  | Buy milk                                               |  |
|  | No due date                                            |  |
|  |--------------------------------------------------------|  |
|  | Write report                                           |  |
|  | Due 2026-12-24                                         |  |
|  +--------------------------------------------------------+  |
+--------------------------------------------------------------+
| footer (unchanged)                                           |
+--------------------------------------------------------------+
```

On widths of 40rem and up the two fields may sit side by side (title wide, date narrow), with the button below. Below 40rem everything stacks. Tasks are rows in one bordered surface (`--surface`, `--border`, `--radius`), split by 1px `--border` lines.

Reuses: `app/layout.tsx` (header, skip link, footer, container), design tokens and the classes `.section`, `.section-head`, `.section-title`, `.section-sub`, `.card`, `.btn`, `.btn-primary` from `app/globals.css`. `app/error.tsx` stays the boundary for unexpected render errors and is not the load error state. `FeatureCard`, the icons and `.hero` are no longer used by this page.

New pieces (names are suggestions for the architect): a server component that loads the tasks and renders the page; a client component `TaskBoard` (form plus list) that keeps the list in state, so a created task appears without a reload; a small `TaskItem` for one row. New CSS for the field label, input, field message and list rows, using the existing tokens. Field and error messages need one error colour token (for example `--danger`, with light and dark values of at least 4.5:1 contrast on `--surface`).

## States

### S1 Task board

| State | When | What the person sees and reads |
|---|---|---|
| Loading (page) | Opening `/` | Nothing separate: the server sends the page with the list already filled in. No skeleton or spinner. |
| Loading (submit) | After pressing "Add task", until the server answers | The button reads "Adding…", is disabled and has `aria-busy="true"`. Fields stay editable and keep their values. |
| Success (list) | GET 200 with tasks | The list as in S1. Each row shows the title, then "Due 2026-12-24" or "No due date". AC-001.1 |
| Empty | GET 200 with `[]` | In the "Tasks" section: "No tasks yet" (muted, centred in the surface). The form above is fully usable. AC-001.2 |
| Success (task added) | POST 201 | The returned task is added as the last row. "No tasks yet" disappears if it was shown. Both fields are empty, field and form messages are cleared. The live region says "Task added: Write report". AC-001.3, AC-001.4 |
| Error: title invalid before sending | Title is empty or whitespace only after trimming | Under "Title": "Enter a title." Nothing is sent, and both values are kept. AC-001.5 |
| Error: title too long before sending | Title is longer than 200 characters after trimming | Under "Title": "The title can have at most 200 characters." Nothing is sent, and both values are kept. AC-001.5 |
| Error: rejected by the server | POST 422 | Under each named field, the item's `msg` exactly as the API sent it (for example "String should have at least 1 character"). Several items for one field are shown one per line. Both values are kept, and no row is added. AC-001.6 |
| Error: save failed | POST unreachable, over 5 s, or any status other than 201 and 422 | In the form message area: "The task could not be saved. Please try again." Both values are kept, and no row is added. AC-001.8 |
| Error: load failed | GET unreachable, over 5 s, or any status other than 200 | In the "Tasks" section, instead of the list: "Tasks could not be loaded. Please try again later." The form section is not shown in this state (see Accessibility, note 1). AC-001.7 |

A new submit clears all earlier field and form messages before it shows the new outcome.

## Accessibility

- Headings: one h1 "Task board"; h2 "Add a task" and h2 "Tasks" label their sections. In the load error state only the h1 and h2 "Tasks" are present.
- Keyboard order: skip link, then header brand, Health, Ready, Metrics, then Title, Due date (optional), Add task, then the footer. Task rows are not focusable, since they have no actions. Enter in either field submits the form.
- Labels: each input has a visible `<label for>` ("Title", "Due date (optional)"). The button's text is its name. The list is `<ol aria-labelledby="tasks-heading">`.
- Field messages: the message element has an id, and the input points to it with `aria-describedby`. While a message is shown the input has `aria-invalid="true"`. Messages begin with a warning icon (`aria-hidden`) and are written in words, so they do not depend on colour. The input border also gets thicker (2px) in the error colour, so its shape changes too.
- Focus after each action:
  - success: focus goes to "Title" (now empty), and the polite live region says "Task added: <title>";
  - invalid title before sending: focus goes to "Title"; the message is read through `aria-describedby`;
  - 422: focus goes to the first field with a message (Title before Due date);
  - save failed: focus stays on "Add task" (it is enabled again), and the form message area is `role="alert"`, so it is read out at once;
  - load failed: no focus change; the message has `role="alert"` and is announced when the page loads.
- Busy state: while sending, the button has `aria-busy="true"` and is disabled. The fields are not disabled, so focus is never lost to a disabled element.
- Dates: each due date is `<time dateTime>`. "No due date" is plain text, not just an empty cell or a colour.
- Contrast: text, muted text and the error colour reach at least 4.5:1 in both the light and the dark theme. The existing `:focus-visible` ring is used for every control.
- Motion: no animation on new rows when `prefers-reduced-motion: reduce` is set (the existing global rule already turns transitions off).

Notes:

1. In the load error state the form is hidden. A task created there would appear in a list that could not be loaded, which would mislead the person. No criterion asks for the form in that state.
2. The spec has no wording for the client-side title messages. "Enter a title." and "The title can have at most 200 characters." are this design's text; AC-001.5 only requires a message at the title field.
