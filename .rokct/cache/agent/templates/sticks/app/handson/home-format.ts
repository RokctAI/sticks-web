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

// How the signed-in home writes amounts, days and times. Pure, so
// tests/panel-home.test.mts runs it on its own.

/** The days and times on the home are South African. */
export const ZONE = "Africa/Johannesburg";

const SIGNS: Record<string, string> = { ZAR: "R", USD: "$", EUR: "€", GBP: "£" };

/** R53,200 or $420: whole amounts, with cents only under 100. An unknown currency is written out: BWP 1,250. */
export function money(amount: number, currency: string): string {
  const cents = Math.abs(amount) < 100 && !Number.isInteger(amount) ? 2 : 0;
  const n = Math.abs(amount).toLocaleString("en-US", { minimumFractionDigits: cents, maximumFractionDigits: cents });
  return `${amount < 0 ? "-" : ""}${SIGNS[currency] ?? (currency ? `${currency} ` : "")}${n}`;
}

export const count = (n: number) => n.toLocaleString("en-US");

const dayOf = (at: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(at);

/** 18 Dec, in the person's language. `day` is a date (2026-12-18) or a moment. */
export function dayMonth(day: string | Date, locale = "en"): string {
  const at = typeof day === "string" && day.length === 10 ? new Date(`${day}T12:00:00Z`) : new Date(day);
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale === "af" ? "af" : "en-US", { timeZone: ZONE, ...options }).format(at);
  return `${part({ day: "numeric" })} ${part({ month: "short" }).replace(".", "")}`;
}

/** 8 Jan 2027, and without the year when it is this one. */
export const dayInYear = (day: string, now: Date, locale = "en") => (day.startsWith(dayOf(now).slice(0, 4)) ? dayMonth(day, locale) : `${dayMonth(day, locale)} ${day.slice(0, 4)}`);

/** A Stick's words with each 2027-01-08 as 8 Jan 2027. A date inside a reference stays. */
export const plainDays = (text: string, now: Date, locale = "en") =>
  text.replace(/(?<![\w/-])\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])(?![\w/-])/g, (day) => dayInYear(day, now, locale));

/** 30 January, for a day that something depends on. */
export const dayInFull = (day: string, locale = "en") => {
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale === "af" ? "af" : "en-US", { timeZone: ZONE, ...options }).format(new Date(`${day}T12:00:00Z`));
  return `${part({ day: "numeric" })} ${part({ month: "long" })}`;
};

/** The month of 2026-05, short: May. */
export const monthName = (month: string, locale = "en") => dayMonth(`${month}-15`, locale).replace(/^\d+ /, "");

/** What a business invoiced this month and is still owed, from api.erp.home_sales (pay_sdk). */
export interface Sales {
  currency: string;
  /** The month's total so far, an amount. */
  month: number;
  /** Every day from the 1st to today. */
  days: { date: string; total: number }[];
  owed: number;
  late: number;
}

/** The month's sales as a figure: the total, and its line from the first day on. */
export const monthOfSales = (books: Sales, locale = "en") => ({
  value: money(books.month, books.currency),
  points: books.days.map((d) => d.total),
  from: books.days[0] ? dayMonth(books.days[0].date, locale) : "",
});

/** When something was asked: a time with today or yesterday, else the day and the time. */
export function askedAt(iso: string, now: Date, locale = "en"): { time: string; day: "today" | "yesterday" | string } {
  const at = new Date(iso);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit" }).format(at);
  const day = dayOf(at);
  if (day === dayOf(now)) return { time, day: "today" };
  if (day === dayOf(new Date(now.getTime() - 86_400_000))) return { time, day: "yesterday" };
  return { time, day: dayMonth(at, locale) };
}

/** The day's name, in the person's language: Friday. */
export const weekday = (at: Date, locale = "en") => {
  const name = new Intl.DateTimeFormat(locale === "af" ? "af" : "en-US", { timeZone: ZONE, weekday: "long" }).format(at);
  return name[0].toUpperCase() + name.slice(1);
};

/** When a Stick's job ended, as the app writes it: the time today, the day this week, the date before that. */
export function endedAt(iso: string, now: Date, locale = "en"): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return "";
  const days = (Date.parse(dayOf(now)) - Date.parse(dayOf(at))) / 86_400_000;
  if (days <= 0) return new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit" }).format(at);
  return days > 6 ? dayMonth(at, locale) : weekday(at, locale);
}

/** Good morning until 12, good afternoon until 18, then good evening. */
export function greetingAt(now: Date): "Good morning" | "Good afternoon" | "Good evening" {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", hourCycle: "h23" }).format(now));
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

/** A Stick's job without the pronouns its text ends in: "Sales (He/him)" is Sales. */
export const jobOf = (role: string) => role.replace(/\s*\((?:he|she|they)\s*\/[^)]*\)/i, "").trim();
