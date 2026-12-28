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

// Sends one answer to a Stick (./page.tsx). The Sticks server checks that the
// question is this person's, still waits and offers that answer.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { sendAnswer } from "../engine";
import { getPanel } from "../person";

export type AnswerState = { problem?: "gone" | "failed" | "empty"; words?: string };

export async function answer(message: string, _: AnswerState, form: FormData): Promise<AnswerState> {
  await getPanel(); // signed in, or on to the sign-in page
  const option = String(form.get("option") ?? "");
  const text = String(form.get("text") ?? "").trim();
  if (!option && !text) return { problem: "empty" };
  const out = await sendAnswer(option ? { message, option } : { message, text });
  if (out === "sent") {
    revalidatePath("/handson", "layout"); // the number in the menu goes down too
    redirect(form.get("from") === "home" ? "/handson?sent=1" : "/handson/answer?sent=1");
  }
  return { problem: out, words: text };
}
