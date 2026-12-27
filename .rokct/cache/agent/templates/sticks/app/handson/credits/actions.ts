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

// Buys a pack of credits (./page.tsx): PayFast takes the money on its own page,
// the platform hears from PayFast that it is paid, and only then are the
// credits added. Nothing the browser says adds any.

import { packArrived, payForPack, type PackPayment } from "../engine";
import { getPanel } from "../person";
import { dropOrder, keepOrder, keptOrder } from "./order";

export async function buy(product: string): Promise<PackPayment["checkout"] | "owner" | "failed"> {
  await getPanel(); // signed in, or on to the sign-in page
  const out = await payForPack(String(product));
  if (typeof out === "string") return out;
  await keepOrder({ product: String(product), order: out.order });
  return out.checkout;
}

/** Whether the pack this browser paid for is in. */
export async function arrived(): Promise<boolean> {
  await getPanel();
  const kept = await keptOrder();
  if (!kept) return true; // another page of this browser saw it come in
  if (!(await packArrived(kept.product, kept.order))) return false;
  await dropOrder();
  return true;
}
