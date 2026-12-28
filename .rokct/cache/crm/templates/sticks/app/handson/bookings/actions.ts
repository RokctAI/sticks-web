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

/** A new booking, or another day or time for one. */
export async function save(name: string | null, values: Values): Promise<Told> {
  const out = await tell<{ name: string }>("api.crm.bookings.save", { ...(name ? { name } : {}), values });
  if (out.problem || !out.name) return { problem: out.problem ?? "This didn't go through. Try again." };
  redirect(`/handson/bookings?done=${name ? "moved" : "added"}`);
}

export async function take(name: string, step: string, values: Values): Promise<Told> {
  if (step === "move") return save(name, values);
  const out = await tell("api.crm.bookings.do", { name, step });
  if (out.problem) return { problem: out.problem };
  redirect(`/handson/bookings?done=${step}`);
}
