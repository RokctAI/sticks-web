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
// A business's own plan, as its server gives it (tenant.api.my_plan): the plan,
// what was paid, the next payment, and what each other plan would mean from today
// on. The server works out every price and day; these pages only show them.

import "server-only";

import { ask, type Refusal } from "../work/result";

export type Cycle = "Monthly" | "Yearly";

/** One plan, with what changing to it means today. */
export interface Offer {
  /** The hub's name: "Pro (Monthly)". */
  plan: string;
  name: string;
  cycle: Cycle;
  price: number;
  credits: number | null;
  storage_gb: number | null;
  tenders: boolean;
  /** A delivery platform of the business's own comes with it; missing from a server that doesn't say. */
  delivery?: boolean;
  /** "current": it is this plan. "now": it starts on payment. "later": when the paid days end. */
  starts: "current" | "now" | "later";
  starts_on: string;
  /** What PayFast takes today; 0 for a plan that starts later. */
  today: number;
  /** What the days already paid for are worth on the new plan, added to its first period. */
  days_left: number;
  days_added: number;
  next_payment_on: string;
}

export interface Payment {
  paid_on: string;
  amount: number;
  currency: string;
  plan: string;
  cycle: Cycle;
  refund?: boolean;
}

export interface MyPlan {
  plan: string;
  name: string;
  cycle: Cycle;
  /** "free": nobody pays for it. */
  state: "paid" | "trial" | "unpaid" | "free";
  price: number;
  currency: string;
  next_payment_on: string | null;
  /** What the next payment is, when a smaller plan waits. */
  next_price: number | null;
  credits: number | null;
  storage_gb: number | null;
  /** Who takes the money. Google Play has its own page for changing a plan. */
  pays_with: "payfast" | "google_play" | null;
  manage_url: string | null;
  /** A smaller plan that waits for the paid days to end. */
  next_plan: { plan: string; name: string; cycle: Cycle; starts_on: string } | null;
  /** The day the plan ends, because its owner stopped it (queue item 835). */
  stops_on: string | null;
  /** The smaller plan, or the stop, can still be called off. */
  can_keep: boolean;
  payments: Payment[];
  /** Only the owner may change it. */
  can_change: boolean;
  offers: Offer[];
}

export const readPlan = (): Promise<MyPlan | Refusal> => ask<MyPlan>("tenant.api.my_plan", {});
