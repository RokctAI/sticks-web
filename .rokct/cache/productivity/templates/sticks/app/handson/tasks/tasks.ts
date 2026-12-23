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

// A person's own tasks, the same ones the Sticks app keeps under Mine: read
// from and saved to the server, so both show the same list.

import "server-only";

import { ask, type Refusal } from "../work/result";

export interface Task {
  /** The id a task has on every device. */
  id: string;
  title: string;
  note: string;
  /** The day it is due, or "". */
  due: string;
  done: boolean;
  priority: "Low" | "Medium" | "High";
}

interface Raw {
  client_id: string;
  subject: string;
  status?: string;
  description?: string | null;
  exp_end_date?: string | null;
  priority?: string | null;
}

const DONE = ["Completed", "Cancelled"];

/** The person's tasks: open ones by day, those without a day last, then what is done. */
export async function myTasks(): Promise<Task[] | Refusal> {
  const all = new Map<string, Task>();
  let after: string | null = null;
  for (let page = 0; page < 10; page++) {
    const got: { tasks: Raw[]; server_time?: string; has_more?: boolean } | Refusal = await ask("api.projects.list_personal_tasks", { modified_after: after, limit: 200 });
    if (typeof got === "string") return got;
    for (const t of got.tasks) {
      all.set(t.client_id, {
        id: t.client_id,
        title: t.subject,
        note: t.description ?? "",
        due: t.exp_end_date ? String(t.exp_end_date).slice(0, 10) : "",
        done: DONE.includes(t.status ?? ""),
        priority: t.priority === "High" || t.priority === "Urgent" ? "High" : t.priority === "Low" ? "Low" : "Medium",
      });
    }
    if (!got.has_more || !got.server_time || got.server_time === after) break;
    after = got.server_time;
  }
  return inOrder([...all.values()]);
}

export const inOrder = (tasks: Task[]) =>
  tasks.sort((a, b) => Number(a.done) - Number(b.done) || (a.due || "9999").localeCompare(b.due || "9999") || a.title.localeCompare(b.title));
