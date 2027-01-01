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

// How a Stick from the Sticks server is drawn on the home. The clothes are the
// Stick's own colour, as in the app; the job picks what it holds, the
// pronouns its text gives pick the figure, and with none the same Stick
// always gets the same one. A Stick earns its v2 look with good jobs, and the
// chief of staff always wears it (Ray 2026-12-25). The team list says who has
// earned it (`v2`); a question says nothing of it, so there only the chief has.

import { LOOKS, type StickLook } from "@/components/custom/landing/sticks-art";

const JOBS: [RegExp, keyof typeof LOOKS, keyof typeof LOOKS][] = [
  // the job, the look for "he", the look for "she"
  [/reliab|develop|engineer|\bit\b|security/i, "books", "marketing"],
  [/tender|grant|bid/i, "tendersOfficer", "tenders"],
  [/sales|customer|support|care|call/i, "sales", "care"],
  [/account|book|payroll|financ|invoice/i, "books", "accounts"],
  [/chief|secretary|assistant|office/i, "owner", "secretary"],
  [/market|content|social|design/i, "owner", "marketing"],
  [/stock|warehouse|operation|logistic|mainten/i, "operations", "castA"],
  [/\bhr\b|human|hiring|people/i, "hr", "payroll"],
];

const shadeOf = (hex: string) =>
  `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.78).toString(16).padStart(2, "0")).join("")}`;

export function lookOf(stick: { id: string; role: string; color: string | null; pronouns: "he" | "she" | null; v2?: boolean }): StickLook {
  const odd = [...stick.id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 2 === 1;
  const he = stick.pronouns ? stick.pronouns === "he" : odd;
  const job = JOBS.find(([words]) => words.test(stick.role));
  const look: StickLook = LOOKS[job ? job[he ? 1 : 2] : he ? "castB" : "castC"];
  const own = stick.color && /^#[0-9a-f]{6}$/i.test(stick.color) ? stick.color : null;
  const v2 = stick.v2 ?? /chief of staff/i.test(stick.role);
  return own ? { ...look, clothes: own, shade: shadeOf(own), v2 } : { ...look, v2 };
}
