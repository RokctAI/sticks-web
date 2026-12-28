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
// How the plan pages write a price and a day. Pure, so tests/plan-words.test.mts runs it on its own.

import { tx } from "@/app/lib/i18n/phrases";

import { count, dayMonth, money } from "../home-format";
import type { Cycle } from "./plan";

/** "R447/pm" or "R4,020/year" (Ray 2026-12-22: just use "/pm"). */
export const priceOf = (price: number, currency: string, cycle: Cycle) => `${money(price, currency)}${tx(cycle === "Yearly" ? "/year" : "/pm")}`;

/** "10 Jan 2027": a payment can be a year away. */
export const fullDay = (day: string, locale = "en") => `${dayMonth(day, locale)} ${day.slice(0, 4)}`;

/** "Pro" or "Pro by the year". */
export const planName = (name: string, cycle: Cycle) => (cycle === "Yearly" ? tx("{plan} by the year").replace("{plan}", name) : name);

export const creditsOf = (n: number | null) => (n ? tx("{n} a month").replace("{n}", count(n)) : "");
export const roomOf = (gb: number | null) => (gb ? `${gb} GB` : "");
