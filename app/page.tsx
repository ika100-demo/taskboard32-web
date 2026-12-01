import { listTasks } from "@/lib/tasks/api";

import { TaskBoard } from "./_components/task-board";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const result = await listTasks();

  return (
    <main id="main-content">
      <div className="section-head">
        <h1 className="section-title">Task board</h1>
        <p className="section-sub">Tasks are listed oldest first.</p>
      </div>
      {result.ok ? (
        <TaskBoard initialTasks={result.tasks} />
      ) : (
        <section className="section" aria-labelledby="tasks-heading">
          <h2 id="tasks-heading" className="section-title">
            Tasks
          </h2>
          <p role="alert">Tasks could not be loaded. Please try again later.</p>
        </section>
      )}
    </main>
  );
}
