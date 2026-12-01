import type { ComponentType } from "react";
import { vi } from "vitest";

export interface TaskJson {
  id: string;
  title: string;
  due_date: string | null;
  created_at: string;
}

export function task(n: number, title: string, due: string | null): TaskJson {
  return { id: `00000000-0000-4000-8000-00000000000${n}`, title, due_date: due, created_at: `2026-12-01T10:0${n}:00Z` };
}

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** Stubs globalThis.fetch and sets TASK_API_URL; returns the mock. */
export function stubFetch(impl: (url: string, init?: RequestInit) => Promise<Response> | Response) {
  process.env.TASK_API_URL = "http://task-api.test";
  const mock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => impl(String(input), init));
  vi.stubGlobal("fetch", mock);
  return mock;
}

/** Calls made to POST /tasks, with the parsed JSON body. */
export function posts(mock: ReturnType<typeof stubFetch>) {
  return mock.mock.calls
    .filter(([, init]) => init?.method === "POST")
    .map(([url, init]) => ({ url: String(url), body: JSON.parse(String(init?.body)) as unknown, init }));
}

// Dynamic imports keep a missing module a failure of one test, not of the whole file.
export async function loadHomePage() {
  return (await import("@/app/page")).default;
}

export async function loadTaskBoard() {
  // import.meta.glob is empty while the file is missing, so only the tests that need it fail.
  const loaders = import.meta.glob<{ TaskBoard: ComponentType<{ initialTasks: TaskJson[] }> }>("../app/_components/task-board.tsx");
  const load = loaders["../app/_components/task-board.tsx"];
  if (!load) throw new Error("app/_components/task-board.tsx does not exist yet");
  return (await load()).TaskBoard;
}
