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

// An error in plain words, for the list: which part of the platform it was in
// and what kind of thing went wrong. Both are read from what the error says of
// itself (file and kind); the file and the error's own name stand under them.
// Pure, so tests/error-words.test.ts runs it on its own.

const PARTS: [RegExp, string][] = [
  [/wallet|billing|payfast|payment|subscription|coupon|refund/, "Payments"],
  [/crm|lead|enquir/, "Customers"],
  [/tender|opportunit|funding/, "Tenders"],
  [/telephon|phone|portab|\bsip\b|calls?\b/, "Calls"],
  [/mail|smtp|letter/, "Email"],
  [/hrms|payroll|leave|attendance/, "Staff"],
  [/erp|invoice|quot|by_hand|book|stock|account/, "Books"],
  [/task|project|ticket/, "Tasks"],
  [/lms|lesson/, "Lessons"],
  [/auth|login|sign|session|user/, "Sign-in"],
  [/agent|stick|engine|gateway|model|plugin/, "Sticks"],
  [/file|storage|backup/, "Files"],
  [/fleet|docker|provision|tenant|move/, "Servers"],
  [/job|schedul|cron|queue/, "Timed jobs"],
];

const KINDS: [RegExp, string][] = [
  [/time(d )?-?out/i, "no answer in time"],
  [/ratelimit|toomany|\b429\b|credit/i, "asked too often, or out of credit"],
  [/permission|forbidden|unauthori[sz]ed|notallowed|\b40[13]\b/i, "it wasn't allowed"],
  [/doesnotexist|notfound|nosuch|\b404\b/i, "something wasn't there"],
  [/connect|refused|unreachable|resolve|ssl|network|socket/i, "it couldn't connect"],
  [/validation|mandatory|invalid/i, "something was filled in wrong"],
  [/integrity|unique|duplicate|deadlock|operational|database|programmingerror|psycopg/i, "the database refused it"],
  [/^(key|type|value|attribute|index|name|zerodivision|assertion|import|modulenotfound|syntax|recursion|unboundlocal|runtime)/i, "a fault in our code"],
];

/** The two halves of the row's title: the part of the platform, and what went wrong. */
export function errorWords(bug: { where: string; error: string }): { part: string; what: string } {
  const where = bug.where.toLowerCase();
  const kind = kindOf(bug.error);
  return {
    part: PARTS.find(([words]) => words.test(where))?.[1] ?? "The platform",
    what: KINDS.find(([words]) => words.test(kind))?.[1] ?? KINDS.slice(0, 7).find(([words]) => words.test(bug.error))?.[1] ?? "something went wrong",
  };
}

/** The error's own name: "KeyError" of "KeyError: 'name'". */
export const kindOf = (error: string) => error.split(":")[0].trim();

/** Its own words after that name, or "". */
export const saidOf = (error: string) => error.slice(kindOf(error).length).replace(/^\s*:\s*/, "").trim();

/** The file of "billing/pay.py:take:88". */
export const fileOf = (where: string) => where.split(":")[0].trim();
