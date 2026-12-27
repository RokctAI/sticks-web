/*
 * Copyright (c) 2026 ROKCT INTELLIGENCE (PTY) LTD
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, version 3.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

// /handson/tasks: a person's own tasks, and /handson/tasks/<id>, one of them.

import { Suspense } from "react";
import { notFound } from "next/navigation";

import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";

import { dayMonth, ZONE } from "../../home-format";
import { PayFirst } from "../../pay-again";
import { getPanel } from "../../person";
import { getUnpaid } from "../../unpaid";
import { WorkDone, WorkHead, WorkLoading, WorkNone } from "../../work/parts";
import { REFUSALS } from "../../work/result";
import { AddTask, TaskForm, TaskRow } from "../task-parts";
import { myTasks, type Task } from "../tasks";
import "../tasks.css";

const DONE: Record<string, string> = { saved: "Saved.", removed: "Removed." };

async function List() {
  const [tasks, unpaid] = await Promise.all([myTasks(), getUnpaid()]);
  if (typeof tasks === "string") return <WorkNone words={REFUSALS[tasks]} />;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(new Date());
  const row = (t: Task) => (
    <TaskRow
      key={t.id}
      locked={!!unpaid}
      task={{
        id: t.id,
        title: t.title,
        done: t.done,
        late: !t.done && !!t.due && t.due < today,
        due: !t.due ? "" : t.due === today ? tx("today") : dayMonth(t.due, currentLocale()),
      }}
    />
  );
  const open = tasks.filter((t) => !t.done);
  const done = tasks.filter((t) => t.done);
  return (
    <>
      {open.length ? <ul className="hub-card task-list">{open.map(row)}</ul> : <WorkNone words={done.length ? "Everything is done." : "You have no tasks here yet."} />}
      {done.length > 0 && (
        <details className="task-done">
          <summary>{tx("Done ({n})").replace("{n}", String(done.length))}</summary>
          <ul className="hub-card task-list">{done.slice(0, 50).map(row)}</ul>
        </details>
      )}
    </>
  );
}

async function One({ id }: { id: string }) {
  const tasks = await myTasks();
  if (typeof tasks === "string") return <WorkNone words={REFUSALS[tasks]} />;
  const task = tasks.find((t) => t.id === id);
  const unpaid = await getUnpaid();
  if (task && unpaid) {
    return (
      <>
        <section className="hub-card work-card">
          <h2>{task.title}</h2>
          {task.note && <p className="work-words">{task.note}</p>}
        </section>
        <PayFirst unpaid={unpaid} words="Pay again to change this." />
      </>
    );
  }
  return task ? <TaskForm task={{ id: task.id, title: task.title, note: task.note, due: task.due, priority: task.priority }} /> : <WorkNone words="This task isn't there any more." />;
}

export default async function TasksPage({ params, searchParams }: { params: Promise<{ at?: string[] }>; searchParams: Promise<{ done?: string }> }) {
  await getPanel(); // signed in, or on to the sign-in page
  const [{ at = [] }, { done }] = await Promise.all([params, searchParams]);
  if (at.length > 1) notFound();
  if (at.length) {
    return (
      <div className="work">
        <WorkHead title={tx("Task")} back={{ href: "/handson/tasks", label: "Tasks" }} />
        <Suspense fallback={<WorkLoading />}>
          <One id={decodeURIComponent(at[0])} />
        </Suspense>
      </div>
    );
  }
  const unpaid = await getUnpaid();
  return (
    <div className="work">
      <WorkHead title={tx("Tasks")} />
      {done && DONE[done] && <WorkDone words={tx(DONE[done])} />}
      {unpaid ? <PayFirst unpaid={unpaid} words="Pay again to add tasks or tick them off." /> : <AddTask />}
      <Suspense fallback={<WorkLoading list />}>
        <List />
      </Suspense>
    </div>
  );
}
