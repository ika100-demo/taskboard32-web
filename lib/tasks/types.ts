export interface Task {
  id: string;
  title: string;
  due_date: string | null;
  created_at: string;
}

export interface NewTask {
  title: string;
  due_date: string | null;
}

export type TaskField = "title" | "due_date";

export type FieldMessages = Partial<Record<TaskField, string[]>>;

export type ListResult = { ok: true; tasks: Task[] } | { ok: false };

export type CreateResult =
  | { kind: "created"; task: Task }
  | { kind: "invalid"; fields: FieldMessages }
  | { kind: "failed" };
