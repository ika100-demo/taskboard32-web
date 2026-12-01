import { logger } from "@/lib/logger";

import type { CreateResult, FieldMessages, ListResult, NewTask, Task, TaskField } from "./types";

export const TASK_API_TIMEOUT_MS = 5000;

const PATH = "/tasks";

function baseUrl(): string {
  const raw = process.env.TASK_API_URL || "http://localhost:8080";
  return raw.replace(/\/+$/, "");
}

function logFailure(method: string, status: number | string): void {
  logger.warn("task api call failed", { method, path: PATH, status });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type Outcome = { status: number; body: unknown } | { error: "timeout" | "network" | "invalid_body" };

/** One call to the Task API; the timeout covers reading the body too. Body is undefined when not JSON. */
async function call(method: "GET" | "POST", input?: NewTask): Promise<Outcome> {
  try {
    const response = await fetch(`${baseUrl()}${PATH}`, {
      method,
      cache: "no-store",
      signal: AbortSignal.timeout(TASK_API_TIMEOUT_MS),
      ...(input
        ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: input.title, due_date: input.due_date }),
          }
        : {}),
    });
    let body: unknown;
    try {
      body = await response.json();
    } catch (err) {
      if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
        return { error: "timeout" };
      }
      return { status: response.status, body: undefined };
    }
    return { status: response.status, body };
  } catch (err) {
    if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
      return { error: "timeout" };
    }
    return { error: "network" };
  }
}

function isTask(value: unknown): value is Task {
  return isRecord(value) && typeof value.id === "string" && typeof value.title === "string";
}

export async function listTasks(): Promise<ListResult> {
  const outcome = await call("GET");
  if ("error" in outcome) {
    logFailure("GET", outcome.error);
    return { ok: false };
  }
  if (outcome.status !== 200) {
    logFailure("GET", outcome.status);
    return { ok: false };
  }
  if (!Array.isArray(outcome.body) || !outcome.body.every(isTask)) {
    logFailure("GET", "invalid_body");
    return { ok: false };
  }
  return { ok: true, tasks: outcome.body };
}

function mapDetail(body: unknown): FieldMessages {
  const fields: FieldMessages = {};
  if (!isRecord(body) || !Array.isArray(body.detail)) return fields;
  for (const item of body.detail) {
    if (!isRecord(item) || typeof item.msg !== "string") continue;
    const field = Array.isArray(item.loc) ? String(item.loc[item.loc.length - 1]) : String(item.loc);
    if (field !== "title" && field !== "due_date") continue;
    const key: TaskField = field;
    (fields[key] ??= []).push(item.msg);
  }
  return fields;
}

export async function createTask(input: NewTask): Promise<CreateResult> {
  const outcome = await call("POST", input);
  if ("error" in outcome) {
    logFailure("POST", outcome.error);
    return { kind: "failed" };
  }
  if (outcome.status === 201) {
    if (isTask(outcome.body)) return { kind: "created", task: outcome.body };
    logFailure("POST", "invalid_body");
    return { kind: "failed" };
  }
  if (outcome.status === 422) {
    const fields = mapDetail(outcome.body);
    if (Object.keys(fields).length > 0) return { kind: "invalid", fields };
    logFailure("POST", "invalid_body");
    return { kind: "failed" };
  }
  logFailure("POST", outcome.status);
  return { kind: "failed" };
}
