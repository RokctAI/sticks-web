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

// The Sticks sign-up's plan dropdown (Ray 2026-12-14: "should be like
// dropdown", "plan had price in dropdown"). The same Sticks plans the
// landing's pricing lists, read on the server from the hub (cached there
// for an hour), each labelled with its price: "Pro · $20 a month".

"use server";

import { loadSticksPlans } from "@/components/custom/landing/sticks-sources.server";

export interface SticksPlanChoice {
  name: string;
  label: string;
}

/** "$20 a month"; a free plan is "Free". */
export async function planPriceLabel(cost: number, currency: string): Promise<string> {
  if (!(cost > 0)) return "Free";
  let money: string;
  try {
    money = new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: cost % 1 ? 2 : 0 }).format(cost);
  } catch {
    money = `${currency} ${cost}`;
  }
  return `${money} a month`;
}

export async function sticksPlanChoices(): Promise<SticksPlanChoice[]> {
  const plans = await loadSticksPlans();
  return Promise.all(
    plans
      .filter((p) => p.name)
      .map(async (p) => {
        const price = await planPriceLabel(p.free ? 0 : p.cost, p.currency);
        return { name: p.name, label: price === "Free" && p.name.toLowerCase() === "free" ? p.name : `${p.name} · ${price}` };
      }),
  );
}
