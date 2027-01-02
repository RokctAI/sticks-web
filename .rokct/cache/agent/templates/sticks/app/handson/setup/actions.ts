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

// The owner's word on the answers of their plan, and the end of it (./setup.ts).
// The server decides who may: only the owner in person.

import { revalidatePath } from "next/cache";

import { getPanel } from "../person";
import { ask } from "../work/result";
import { setupOf, type Setup } from "./questions";
import { shows } from "./setup";

export type Told = { setup: Setup } | { problem: string };

const NOT_DONE = "That didn't go through. Try again.";

async function tell(cmd: string, payload: Record<string, unknown>): Promise<Told> {
  await getPanel(); // signed in, or on to the sign-in page
  const got = await ask<{ message?: string }>(cmd, { ...payload, ...(await shows()) });
  if (got === "closed") return { problem: "Only the owner of the business can do this, and only while its plan is open." };
  const setup = typeof got === "string" ? null : setupOf(got);
  if (!setup) return { problem: (typeof got !== "string" && got.message) || NOT_DONE };
  return { setup };
}

/** Answers as they stood on the page, changed or not; an empty one leaves its question out. */
export async function confirmAnswers(answers: Record<string, string>): Promise<Told> {
  const given = Object.entries(answers ?? {}).map(([key, value]) => [String(key), String(value).trim()] as const);
  const out = await tell("api.sticks.confirm_plan_answers", { answers: Object.fromEntries(given) });
  // Once the plan stands the menu may lose the page with the last answer.
  if ("setup" in out && out.setup.done) revalidatePath("/handson", "layout");
  return out;
}

/** What is confirmed becomes the plan. */
export async function finishSetup(): Promise<Told> {
  const out = await tell("api.sticks.finish_plan_answers", {});
  if ("setup" in out) revalidatePath("/handson", "layout");
  return out;
}
