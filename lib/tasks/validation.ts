import type { TaskField } from "./types";

export const TITLE_MAX = 200;
export const MSG_TITLE_EMPTY = "Enter a title.";
export const MSG_TITLE_TOO_LONG = "The title can have at most 200 characters.";

/** body: any object; returns {} when valid, else one message per invalid field. */
export function validateNewTask(
  body: Record<string, unknown>,
): Partial<Record<TaskField, string>> {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (title.length === 0) return { title: MSG_TITLE_EMPTY };
  if (title.length > TITLE_MAX) return { title: MSG_TITLE_TOO_LONG };
  return {};
}
