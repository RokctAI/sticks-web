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

// The Sticks sign-up's plan dropdown (Ray 2026-12-14, render approved:
// "plans should not show like that in signup. should be like dropdown").
// The options are the same Sticks plans the landing's pricing lists, read
// on the server from the hub, so the plan a visitor tapped there
// (/register?plan=<name>) is one of them and starts selected.

"use server";

import { loadSticksPlans } from "@/components/custom/landing/sticks-sources.server";

/** The Sticks plans' names, in the landing's order. */
export async function sticksPlanNames(): Promise<string[]> {
  const plans = await loadSticksPlans();
  return plans.map((p) => p.name).filter(Boolean);
}
