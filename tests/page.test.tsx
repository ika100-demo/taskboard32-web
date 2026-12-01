import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GET as health } from "@/app/api/health/route";
import { GET as ready } from "@/app/api/ready/route";

import { json, loadHomePage, stubFetch, task } from "./task-helpers";

const LOAD_ERROR = "Tasks could not be loaded. Please try again later.";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HomePage task list", () => {
  it("AC-001.1 lists the tasks in API order with due dates or 'No due date'", async () => {
    const tasks = [task(1, "Zebra", "2026-12-24"), task(2, "Apple", null), task(3, "Mango", "2027-01-05")];
    const fetchMock = stubFetch(() => json(200, tasks));
    const HomePage = await loadHomePage();
    render(await HomePage());

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit | undefined];
    expect(url).toBe("http://task-api.test/tasks");
    expect(init?.method ?? "GET").toBe("GET");

    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("Zebra");
    expect(items[0]).toHaveTextContent("2026-12-24");
    expect(items[1]).toHaveTextContent("Apple");
    expect(items[1]).toHaveTextContent("No due date");
    expect(items[2]).toHaveTextContent("Mango");
    expect(items[2]).toHaveTextContent("2027-01-05");
    expect(items[0]).not.toHaveTextContent("No due date");
  });

  it("AC-001.1 the starter page content is gone", async () => {
    stubFetch(() => json(200, [task(1, "One", null)]));
    const HomePage = await loadHomePage();
    render(await HomePage());

    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.queryByRole("heading", { name: "taskboard32-web" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "What's included" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Get started" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Check health" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("AC-001.2 shows 'No tasks yet' and the form when the API answers []", async () => {
    stubFetch(() => json(200, []));
    const HomePage = await loadHomePage();
    render(await HomePage());

    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
    expect(screen.getByLabelText("Due date (optional)")).toHaveAttribute("type", "date");
    expect(screen.getByRole("button", { name: "Add task" })).toBeInTheDocument();
  });
});

describe("HomePage when the Task API fails", () => {
  const failures: Array<[string, () => Promise<Response> | Response]> = [
    ["a connection error", () => Promise.reject(new TypeError("fetch failed"))],
    ["a timeout", () => Promise.reject(new DOMException("The operation timed out.", "TimeoutError"))],
    ["a 503", () => json(503, { detail: "Task storage is unavailable" })],
    ["a 500", () => json(500, { detail: "boom" })],
    ["a 404", () => json(404, {})],
    ["a 200 that is not a JSON array", () => json(200, { tasks: [] })],
  ];

  for (const [name, impl] of failures) {
    it(`AC-001.7 shows the load error instead of the list on ${name}, and the probes still answer 200`, async () => {
      const fetchMock = stubFetch(impl);
      const HomePage = await loadHomePage();
      render(await HomePage());

      expect(screen.getByText(LOAD_ERROR)).toBeInTheDocument();
      expect(screen.queryByRole("list")).not.toBeInTheDocument();
      expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();

      const callsAfterPage = fetchMock.mock.calls.length;
      expect(health().status).toBe(200);
      expect(ready().status).toBe(200);
      expect(fetchMock.mock.calls.length).toBe(callsAfterPage);
    });
  }

  it("AC-001.7 gives the API call a 5 second abort signal", async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
    try {
      const fetchMock = stubFetch(() => json(200, []));
      const HomePage = await loadHomePage();
      render(await HomePage());
      const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      expect(timeoutSpy).toHaveBeenCalledWith(5000);
    } finally {
      timeoutSpy.mockRestore();
    }
  });
});
