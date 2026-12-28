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

export async function add(values: Values): Promise<Told> {
  const out = await tell<{ name: string }>("api.crm.enquiries.add", { values });
  if (out.problem || !out.name) return { problem: out.problem ?? "This didn't go through. Try again." };
  redirect(`/handson/enquiries/${encodeURIComponent(out.name)}?done=added`);
}

/** Moves it, keeps a note, or makes them a customer. */
export async function take(name: string, step: string, values: Values): Promise<Told> {
  const out = await tell<{ customer: string }>("api.crm.enquiries.do", { name, step, values });
  if (out.problem) return { problem: out.problem };
  if (out.customer) redirect(`/handson/customers/${encodeURIComponent(out.customer)}`);
  redirect(`/handson/enquiries/${encodeURIComponent(name)}?done=${step === "note" ? "note" : "moved"}`);
}
