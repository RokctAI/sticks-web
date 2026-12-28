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

import { redirect } from "next/navigation";

import type { Told, Values } from "../work/ask";
import { tell } from "../work/result";

/** Days off: a person's own, or written down for one of the staff (values.employee). */
export async function askFor(values: Values): Promise<Told> {
  const out = await tell("api.hr.leave.ask", { values });
  if (out.problem) return { problem: out.problem };
  redirect(`/handson/leave?done=${values.employee ? "added" : "asked"}`);
}

export async function take(name: string, step: string, { reason }: Values): Promise<Told> {
  const out = step === "back" ? await tell("api.hr.leave.take_back", { name }) : await tell("api.hr.leave.answer", { name, yes: step === "yes", ...(reason ? { reason } : {}) });
  if (out.problem) return { problem: out.problem };
  redirect(`/handson/leave?done=${step}`);
}
