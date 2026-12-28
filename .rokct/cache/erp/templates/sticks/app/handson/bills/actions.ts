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

import { howMany, typed } from "../work/amounts";
import type { Told, Values } from "../work/ask";
import { tell } from "../work/result";

const NOT_A_NUMBER = "The amount is not a number we can use.";

/** Writes a bill down; `paid` when it was paid already, today. */
export async function add(today: string, { amount, paid, how, ...values }: Values): Promise<Told> {
  if (!(typed(amount ?? "") > 0)) return { problem: NOT_A_NUMBER };
  const out = await tell<{ name: string }>("api.erp.bills.save", { values: { ...values, amount: typed(amount), ...(paid ? { paid: true, how, date: today } : {}) } });
  if (out.problem || !out.name) return { problem: out.problem ?? "This didn't go through. Try again." };
  redirect(`/handson/bills/${encodeURIComponent(out.name)}?done=added`);
}

export async function take(name: string, step: string, { amount, ...values }: Values): Promise<Told> {
  if (step === "paid" && !(typed(amount ?? "") > 0)) return { problem: NOT_A_NUMBER };
  const out = await tell<{ gone: boolean }>("api.erp.bills.do", { name, step, values: step === "paid" ? { ...values, amount: typed(amount) } : values });
  if (out.problem) return { problem: out.problem };
  redirect(out.gone ? "/handson/bills?done=gone" : `/handson/bills/${encodeURIComponent(name)}?done=${step}`);
}

/** One product of the shelf, or a new one called values.title. */
export async function count(name: string | null, { qty, want, title }: Values): Promise<Told> {
  if (Number.isNaN(howMany(qty ?? "")) || (want && Number.isNaN(howMany(want)))) return { problem: "Check the numbers: how many there are, and from how few on to tell you." };
  const out = await tell("api.erp.stock_count.save", { ...(name ? { name } : { title }), qty: howMany(qty), want: want ? howMany(want) : name ? 0 : null });
  if (out.problem) return { problem: out.problem };
  redirect("/handson/stock?done=counted");
}
