import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { json, loadTaskBoard, posts, stubFetch, task } from "./task-helpers";

const SAVE_ERROR = "The task could not be saved. Please try again.";

afterEach(() => {
  vi.unstubAllGlobals();
});

async function renderBoard(initial: ReturnType<typeof task>[] = []) {
  const TaskBoard = await loadTaskBoard();
  render(<TaskBoard initialTasks={initial} />);
}

function fill(title: string, due: string) {
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: title } });
  fireEvent.change(screen.getByLabelText("Due date (optional)"), { target: { value: due } });
}

async function submit() {
  fireEvent.click(screen.getByRole("button", { name: "Add task" }));
  // wait until the pending state is over and the button reads "Add task" again
  await waitFor(() => expect(screen.getByRole("button", { name: "Add task" })).not.toBeDisabled());
}

describe("TaskBoard creating a task", () => {
  it("AC-001.3 sends POST /tasks with title and due date and shows the created task, clearing the form", async () => {
    const created = task(1, "Server stored report", "2027-02-03");
    const fetchMock = stubFetch(() => json(201, created));
    await renderBoard();

    fill("Write report", "2026-12-24");
    await submit();

    const sent = posts(fetchMock);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.url).toBe("http://task-api.test/tasks");
    expect(sent[0]?.body).toEqual({ title: "Write report", due_date: "2026-12-24" });
    expect(new Headers(sent[0]?.init?.headers).get("content-type")).toContain("application/json");

    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent("Server stored report");
    expect(items[0]).toHaveTextContent("2027-02-03");
    expect(items[0]).not.toHaveTextContent("Write report");
    expect(items[0]).not.toHaveTextContent("2026-12-24");
    expect(screen.getByLabelText("Title")).toHaveValue("");
    expect(screen.getByLabelText("Due date (optional)")).toHaveValue("");
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
  });

  it("AC-001.3 appends the new task after the existing ones", async () => {
    stubFetch(() => json(201, task(2, "Second", null)));
    await renderBoard([task(1, "First", null)]);

    fill("Second", "");
    await submit();

    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([expect.stringContaining("First"), expect.stringContaining("Second")]);
  });

  it("AC-001.4 sends due_date null for an empty date and shows 'No due date'", async () => {
    const fetchMock = stubFetch(() => json(201, task(1, "No date task", null)));
    await renderBoard();

    fill("No date task", "");
    await submit();

    expect(posts(fetchMock)[0]?.body).toEqual({ title: "No date task", due_date: null });
    expect(within(screen.getByRole("list")).getByRole("listitem")).toHaveTextContent("No due date");
  });
});

describe("TaskBoard client-side title validation", () => {
  const cases: Array<[string, string]> = [
    ["an empty title", ""],
    ["a whitespace-only title", "   \t "],
    ["a title of 201 characters", "x".repeat(201)],
    ["a title of 201 characters after trimming", `  ${"y".repeat(201)}  `],
  ];

  for (const [name, title] of cases) {
    it(`AC-001.5 shows a message at the title field, keeps the values and sends nothing for ${name}`, async () => {
      const fetchMock = stubFetch(() => json(201, task(1, "should not happen", null)));
      await renderBoard();

      fill(title, "2026-12-24");
      fireEvent.click(screen.getByRole("button", { name: "Add task" }));

      const input = screen.getByLabelText("Title");
      await waitFor(() => expect(input).toHaveAttribute("aria-invalid", "true"));
      const describedBy = input.getAttribute("aria-describedby");
      expect(describedBy).toBeTruthy();
      expect(document.getElementById(describedBy as string)?.textContent?.trim()).toBeTruthy();
      expect(input).toHaveValue(title);
      expect(screen.getByLabelText("Due date (optional)")).toHaveValue("2026-12-24");
      expect(posts(fetchMock)).toHaveLength(0);
      expect(screen.queryByRole("list")).not.toBeInTheDocument();
    });
  }

  it("AC-001.5 accepts a title of exactly 200 characters", async () => {
    const title = "z".repeat(200);
    const fetchMock = stubFetch(() => json(201, task(1, title, null)));
    await renderBoard();

    fill(` ${title} `, "");
    await submit();

    expect(posts(fetchMock)).toHaveLength(1);
    expect(posts(fetchMock)[0]?.body).toEqual({ title, due_date: null });
  });
});

describe("TaskBoard when the API answers 422", () => {
  it("AC-001.6 shows each msg at the field its loc ends with, keeps the values and adds no task", async () => {
    stubFetch(() =>
      json(422, {
        detail: [
          { loc: ["body", "title"], msg: "String should have at least 1 character", type: "string_too_short" },
          { loc: ["body", "title"], msg: "Second title problem", type: "value_error" },
          { loc: ["body", "due_date"], msg: "Input should be a valid date", type: "value_error" },
        ],
      }),
    );
    await renderBoard();

    fill("Write report", "2026-12-24");
    await submit();

    const titleMsg = document.getElementById(screen.getByLabelText("Title").getAttribute("aria-describedby") ?? "none");
    expect(titleMsg).toHaveTextContent("String should have at least 1 character");
    expect(titleMsg).toHaveTextContent("Second title problem");
    const dueMsg = document.getElementById(screen.getByLabelText("Due date (optional)").getAttribute("aria-describedby") ?? "none");
    expect(dueMsg).toHaveTextContent("Input should be a valid date");
    expect(screen.getByLabelText("Title")).toHaveValue("Write report");
    expect(screen.getByLabelText("Due date (optional)")).toHaveValue("2026-12-24");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.queryByText(SAVE_ERROR)).not.toBeInTheDocument();
  });

  it("AC-001.6 accepts loc given as the plain field name", async () => {
    stubFetch(() => json(422, { detail: [{ loc: "title", msg: "Title is bad", type: "string_too_long" }] }));
    await renderBoard();

    fill("Write report", "");
    await submit();

    const titleMsg = document.getElementById(screen.getByLabelText("Title").getAttribute("aria-describedby") ?? "none");
    expect(titleMsg).toHaveTextContent("Title is bad");
    expect(screen.getByLabelText("Title")).toHaveValue("Write report");
  });
});

describe("TaskBoard when saving fails", () => {
  const failures: Array<[string, () => Promise<Response> | Response]> = [
    ["a connection error", () => Promise.reject(new TypeError("fetch failed"))],
    ["a timeout", () => Promise.reject(new DOMException("The operation timed out.", "TimeoutError"))],
    ["a 503", () => json(503, { detail: "Task storage is unavailable" })],
    ["a 500", () => json(500, { detail: "boom" })],
    ["a 200 instead of 201", () => json(200, task(1, "Write report", null))],
    ["a body that is not JSON", () => new Response("<html>bad gateway</html>", { status: 502 })],
    ["a 422 without items at title or due_date", () => json(422, { detail: [{ loc: ["body", "other"], msg: "x", type: "y" }] })],
  ];

  for (const [name, impl] of failures) {
    it(`AC-001.8 shows the save error and keeps title and due date on ${name}`, async () => {
      const fetchMock = stubFetch(impl);
      await renderBoard();

      fill("Write report", "2026-12-24");
      await submit();

      expect(screen.getByText(SAVE_ERROR)).toBeInTheDocument();
      expect(screen.getByLabelText("Title")).toHaveValue("Write report");
      expect(screen.getByLabelText("Due date (optional)")).toHaveValue("2026-12-24");
      expect(screen.queryByRole("list")).not.toBeInTheDocument();
      expect(posts(fetchMock)).toHaveLength(1); // never retried
    });
  }

  it("AC-001.8 gives the POST a 5 second abort signal", async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
    try {
      const fetchMock = stubFetch(() => json(201, task(1, "Write report", null)));
      await renderBoard();

      fill("Write report", "");
      await submit();

      expect(posts(fetchMock)[0]?.init?.signal).toBeInstanceOf(AbortSignal);
      expect(timeoutSpy).toHaveBeenCalledWith(5000);
    } finally {
      timeoutSpy.mockRestore();
    }
  });
});
