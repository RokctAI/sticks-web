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

"use server";

// Adds, changes, ticks and removes one of the signed-in person's own tasks.
// The server keeps every task with its owner, so nobody reaches another's.

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { getPanel } from "../person";
import { ask } from "../work/result";

const NOT_DONE = {
  closed: "This wasn't saved. You don't have the rights for it, or the business's plan has ended.",
  gone: "This task isn't there any more.",
  failed: "This didn't go through. Try again.",
};

export type TaskState = { problem?: string; added?: number };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

async function keep(id: string, values: Record<string, unknown>): Promise<string | null> {
  await getPanel(); // signed in, or on to the sign-in page
  const out = await ask<object>("api.projects.sync_personal_task", { client_id: id, ...values });
  return typeof out === "string" ? NOT_DONE[out] : null;
}

function read(form: FormData) {
  const text = (field: string) => String(form.get(field) ?? "").trim();
  const due = text("due");
  return { title: text("title").slice(0, 140), due: DAY.test(due) ? due : "", note: text("note").slice(0, 4000), priority: text("priority") };
}

export async function add(before: TaskState, form: FormData): Promise<TaskState> {
  const { title, due } = read(form);
  if (!title) return { problem: "Say what has to be done." };
  const problem = await keep(`web-${randomUUID()}`, { title, ...(due ? { deadline: due } : {}) });
  if (problem) return { problem };
  revalidatePath("/handson/tasks");
  return { added: (before.added ?? 0) + 1 };
}

export async function change(id: string, _: TaskState, form: FormData): Promise<TaskState> {
  const { title, due, note, priority } = read(form);
  if (!title) return { problem: "Say what has to be done." };
  const problem = await keep(id, { title, deadline: due, description: note, ...(["Low", "Medium", "High"].includes(priority) ? { priority } : {}) });
  if (problem) return { problem };
  redirect("/handson/tasks?done=saved");
}

export async function tick(id: string, done: boolean): Promise<TaskState> {
  const problem = await keep(id, { is_done: done ? 1 : 0 });
  if (problem) return { problem };
  revalidatePath("/handson/tasks");
  return {};
}

export async function remove(id: string): Promise<TaskState> {
  await getPanel();
  const out = await ask<object>("api.projects.delete_personal_task", { client_id: id });
  if (typeof out === "string" && out !== "gone") return { problem: NOT_DONE[out] };
  redirect("/handson/tasks?done=removed");
}
