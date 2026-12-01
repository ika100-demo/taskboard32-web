"use server";

import { createTask } from "@/lib/tasks/api";
import type { CreateResult, NewTask } from "@/lib/tasks/types";
import { validateNewTask } from "@/lib/tasks/validation";

export async function createTaskAction(input: NewTask): Promise<CreateResult> {
  const errors = validateNewTask({ title: input?.title, due_date: input?.due_date });
  if (errors.title) return { kind: "invalid", fields: { title: [errors.title] } };
  return createTask({ title: input.title.trim(), due_date: input.due_date || null });
}
