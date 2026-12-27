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
// for an hour), each labelled with its price: "Pro · $20/pm", and the same
// plans by the year after them: "Pro · $225/year".

"use server";

import { yearlyPlan } from "@/components/custom/landing/sticks-landing-config";
import { SIGN_UP_PRICE_MS, loadSticksPlans } from "@/components/custom/landing/sticks-sources.server";

export interface SticksPlanChoice {
  /** What the form sends: "Pro", or "Pro (Yearly)" for the plan paid by the year. */
  name: string;
  /** The plan's own name, without the year. */
  plan: string;
  yearly: boolean;
  /** The hub's cost for the month or the year, in `currency`; 0 for a free plan. */
  cost: number;
  currency: string;
  trialDays: number;
  /** AI credits a month and in the free trial; null while the hub doesn't count them. */
  credits: number | null;
  trialCredits: number | null;
}

/** The Sticks plans as the landing's pricing lists them (register/register-view.tsx prices them). */
export async function sticksPlanChoices(): Promise<SticksPlanChoice[]> {
  const plans = (await loadSticksPlans(SIGN_UP_PRICE_MS)).filter((p) => p.name);
  return [
    ...plans.map((p) => ({ name: p.name, plan: p.name, yearly: false, cost: p.free ? 0 : p.cost, currency: p.currency, trialDays: p.trialDays, credits: p.credits, trialCredits: p.trialCredits })),
    ...plans.flatMap((p) => (p.year ? [{ name: yearlyPlan(p.name), plan: p.name, yearly: true, cost: p.year.cost, currency: p.currency, trialDays: p.year.trialDays, credits: p.year.credits, trialCredits: p.trialCredits }] : [])),
  ];
}
