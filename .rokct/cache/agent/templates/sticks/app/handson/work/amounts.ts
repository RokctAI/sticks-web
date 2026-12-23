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

// How the work pages write money and days. Pure, so tests/work-pages.test.mts runs it on its own.

const SIGNS: Record<string, string> = { ZAR: "R", USD: "$", EUR: "€", GBP: "£" };

/** R1,290.00: a document's amount always has its cents. An unknown currency is written out: BWP 1,250.00. */
export function cash(amount: number, currency: string): string {
  const n = Math.abs(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${amount < 0 ? "-" : ""}${SIGNS[currency] ?? (currency ? `${currency} ` : "")}${n}`;
}

/** What somebody typed as an amount: "1 290,50", "R1,290.50" and "1290.5" are all 1290.5. NaN when it is none. */
export function typed(text: string): number {
  const s = text.replace(/[^\d.,-]/g, "");
  if (!/\d/.test(s)) return NaN;
  const last = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
  // the last mark is the decimal one when one or two digits follow it; any other mark only groups thousands
  const cents = last >= 0 && /^\d{1,2}$/.test(s.slice(last + 1));
  const whole = (cents ? s.slice(0, last) : s).replace(/[.,]/g, "");
  return Number(cents ? `${whole || "0"}.${s.slice(last + 1)}` : whole);
}

/** How many: whole numbers, and halves typed with a dot or a comma. */
export const howMany = (text: string) => (/^\s*\d*[.,]?\d+\s*$/.test(text) ? Number(text.trim().replace(",", ".")) : NaN);

/** A line's amount, to the cent; 0 while it is still being typed. */
export const lineTotal = (qty: string, price: string) => {
  const sum = howMany(qty) * typed(price);
  return Number.isFinite(sum) ? Math.round(sum * 100) / 100 : 0;
};

/** A day some days on: 2026-12-23 and 30 is 2027-01-22. */
export function daysOn(day: string, days: number): string {
  const at = new Date(`${day}T12:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}
