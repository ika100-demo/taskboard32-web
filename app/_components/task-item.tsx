import type { Task } from "@/lib/tasks/types";

export type TaskItemProps = { task: Task };

export function TaskItem({ task }: TaskItemProps) {
  return (
    <li className="task-row">
      <span className="task-title">{task.title}</span>
      <span className="task-due">
        {task.due_date ? (
          <>
            Due <time dateTime={task.due_date}>{task.due_date}</time>
          </>
        ) : (
          "No due date"
        )}
      </span>
    </li>
  );
}
