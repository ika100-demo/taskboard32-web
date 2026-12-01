"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

import { createTaskAction } from "@/app/_actions/create-task";
import type { CreateResult, FieldMessages, Task } from "@/lib/tasks/types";
import { validateNewTask } from "@/lib/tasks/validation";

import { TaskItem } from "./task-item";

export type TaskBoardProps = { initialTasks: Task[] };

type FocusTarget = "title" | "due_date" | "button";

const SAVE_ERROR = "The task could not be saved. Please try again.";

function FieldMessage({ id, messages }: { id: string; messages: string[] | undefined }) {
  if (!messages || messages.length === 0) return <div id={id} className="field-message-slot" />;
  return (
    <div id={id} className="field-message">
      {messages.map((m, i) => (
        <p key={i}>
          {m}
        </p>
      ))}
    </div>
  );
}

export function TaskBoard({ initialTasks }: TaskBoardProps) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [messages, setMessages] = useState<FieldMessages>({});
  const [formMessage, setFormMessage] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [pending, setPending] = useState(false);
  const [focusRequest, setFocusRequest] = useState<{ target: FocusTarget; n: number } | null>(null);

  const titleRef = useRef<HTMLInputElement>(null);
  const dueRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!focusRequest) return;
    const el = { title: titleRef, due_date: dueRef, button: buttonRef }[focusRequest.target].current;
    el?.focus();
  }, [focusRequest]);

  function requestFocus(target: FocusTarget) {
    setFocusRequest((prev) => ({ target, n: (prev?.n ?? 0) + 1 }));
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setMessages({});
    setFormMessage("");
    setAnnouncement("");

    const errs = validateNewTask({ title, due_date: dueDate });
    if (errs.title) {
      setMessages({ title: [errs.title] });
      requestFocus("title");
      return;
    }

    setPending(true);
    let result: CreateResult;
    try {
      result = await createTaskAction({ title, due_date: dueDate || null });
    } catch {
      result = { kind: "failed" };
    }
    setPending(false);

    if (result.kind === "created") {
      setTasks((prev) => [...prev, result.task]);
      setTitle("");
      setDueDate("");
      setAnnouncement(`Task added: ${result.task.title}`);
      requestFocus("title");
    } else if (result.kind === "invalid") {
      setMessages(result.fields);
      requestFocus(result.fields.title?.length ? "title" : "due_date");
    } else {
      setFormMessage(SAVE_ERROR);
      requestFocus("button");
    }
  }

  const titleMsgs = messages.title?.length ? messages.title : undefined;
  const dueMsgs = messages.due_date?.length ? messages.due_date : undefined;

  return (
    <>
      <section className="section" aria-labelledby="add-task-heading">
        <h2 id="add-task-heading" className="section-title">
          Add a task
        </h2>
        <form className="card card-static task-form" noValidate onSubmit={onSubmit}>
          <div className="field-row">
            <div className="field">
              <label htmlFor="task-title" className="field-label">
                Title
              </label>
              <input
                id="task-title"
                ref={titleRef}
                type="text"
                className="field-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-invalid={titleMsgs ? "true" : undefined}
                aria-describedby={titleMsgs ? "task-title-error" : undefined}
              />
              <FieldMessage id="task-title-error" messages={titleMsgs} />
            </div>
            <div className="field">
              <label htmlFor="task-due-date" className="field-label">
                Due date (optional)
              </label>
              <input
                id="task-due-date"
                ref={dueRef}
                type="date"
                className="field-input"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                aria-invalid={dueMsgs ? "true" : undefined}
                aria-describedby={dueMsgs ? "task-due-date-error" : undefined}
              />
              <FieldMessage id="task-due-date-error" messages={dueMsgs} />
            </div>
          </div>
          <div id="task-form-error" role="alert" className={formMessage ? "field-message" : undefined}>
            {formMessage ? (
              <p>
                {formMessage}
              </p>
            ) : null}
          </div>
          <div>
            <button
              ref={buttonRef}
              type="submit"
              className="btn btn-primary"
              disabled={pending}
              aria-busy={pending ? "true" : undefined}
            >
              {pending ? "Adding…" : "Add task"}
            </button>
          </div>
          <div className="visually-hidden" aria-live="polite">
            {announcement}
          </div>
        </form>
      </section>

      <section className="section" aria-labelledby="tasks-heading">
        <h2 id="tasks-heading" className="section-title">
          Tasks
        </h2>
        {tasks.length === 0 ? (
          <p className="task-empty">No tasks yet</p>
        ) : (
          <ol className="task-list" aria-labelledby="tasks-heading">
            {tasks.map((t) => (
              <TaskItem key={t.id} task={t} />
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
