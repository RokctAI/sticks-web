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

// The owner changes the business's plan (queue item 706). The server works out
// the price again and refuses one that isn't what was on the button.

import { redirect } from "next/navigation";

import { getPanel } from "../person";
import { ask } from "../work/result";

const NOT_DONE = {
  closed: "Only the owner of the business can change the plan.",
  gone: "That plan isn't sold any more. Open the page again to see the plans.",
  failed: "That didn't work just now. Nothing was taken. Try again in a minute.",
};

export type Change = { payment: { url: string; fields: Record<string, string> } } | { problem: string };

/** PayFast's checkout for the new plan: today's price for one that starts now, nothing today for one that starts later. */
export async function changePlan(plan: string, today: number): Promise<Change> {
  await getPanel();
  const out = await ask<{ payment?: { url?: string; fields?: Record<string, string> }; problem?: string }>("tenant.api.change_my_plan", { plan: String(plan).slice(0, 80), today: Number(today) });
  if (typeof out === "string") return { problem: NOT_DONE[out] };
  if (out.payment?.url?.startsWith("https://") && out.payment.fields) return { payment: { url: out.payment.url, fields: out.payment.fields } };
  return { problem: out.problem ?? NOT_DONE.failed };
}

/** The plan ends when the paid days do, and nothing more is taken. */
export async function stopPlan(): Promise<{ problem?: string }> {
  await getPanel();
  const out = await ask<{ ok?: boolean; problem?: string }>("tenant.api.stop_my_plan", {});
  if (typeof out === "string") return { problem: NOT_DONE[out] };
  if (!out.ok) return { problem: out.problem ?? NOT_DONE.failed };
  redirect("/handson/plan?done=stopped");
}

/** A smaller plan was picked or the plan was stopped, and the owner stays with the one they have. */
export async function keepPlan(): Promise<{ problem?: string }> {
  await getPanel();
  const out = await ask<{ ok?: boolean; problem?: string }>("tenant.api.keep_my_plan", {});
  if (typeof out === "string") return { problem: NOT_DONE[out] };
  if (!out.ok) return { problem: out.problem ?? NOT_DONE.failed };
  redirect("/handson/plan?done=kept");
}
