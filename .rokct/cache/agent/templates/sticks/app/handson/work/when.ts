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

// The days and times on a work page, in words: today 09:12, yesterday, 18 Dec, 4 Jan 2027.

import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";

import { dayMonth, ZONE } from "../home-format";
import { daysOn } from "./amounts";
import { clockOf } from "./place";

export const todayIs = () => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(new Date());

/** 18 Dec, and with its year when that is another one. */
export function dayOf(at?: string | null): string {
  const day = at?.slice(0, 10);
  return day ? `${dayMonth(day, currentLocale())}${day.slice(0, 4) === todayIs().slice(0, 4) ? "" : ` ${day.slice(0, 4)}`}` : "";
}

/** Today and the days beside it by their name, any other day as dayOf writes it. */
export function dayName(at?: string | null): string {
  const day = at?.slice(0, 10), today = todayIs();
  return day === today ? tx("today") : day === daysOn(today, -1) ? tx("yesterday") : day === daysOn(today, 1) ? tx("tomorrow") : dayOf(at);
}

/** A moment: with its time while it is today or yesterday. */
export function whenOf(at?: string | null): string {
  const day = dayName(at), near = !!at && at.slice(0, 10) >= daysOn(todayIs(), -1);
  return near && clockOf(at) ? `${day} ${clockOf(at)}` : day;
}
