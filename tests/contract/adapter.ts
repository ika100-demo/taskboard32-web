// Project-owned: wires the contract check (tests/contract.test.ts) to the task form (spec 110).
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { expect, vi } from "vitest";

import { TaskBoard } from "@/app/_components/task-board";
import type { ContractAdapter, FieldErrors } from "@/lib/contract/engine";
import { validateNewTask } from "@/lib/tasks/validation";

function text(id: string): string | undefined {
  const value = document.getElementById(id)?.textContent?.trim();
  return value ? value : undefined;
}

export const adapter: ContractAdapter = {
  base: () => ({ title: "Write report", due_date: null }),
  validate: (_endpoint, body) => validateNewTask(body) as FieldErrors,
  showResponse: async (_endpoint, response) => {
    process.env.TASK_API_URL = "http://task-api.test";
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify(response.body), {
            status: response.status,
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );
    try {
      const { unmount } = render(createElement(TaskBoard, { initialTasks: [] }));
      try {
        fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Write report" } });
        fireEvent.click(screen.getByRole("button", { name: "Add task" }));
        await waitFor(() => expect(screen.getByRole("button", { name: "Add task" })).not.toBeDisabled());

        const fields: FieldErrors = {};
        const title = text("task-title-error");
        const due = text("task-due-date-error");
        if (title) fields.title = title;
        if (due) fields.due_date = due;
        const form = text("task-form-error");
        return form ? { fields, form } : { fields };
      } finally {
        unmount();
      }
    } finally {
      vi.unstubAllGlobals();
    }
  },
};
