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

// Why something with the people of a business was not done, in words a person
// can use, and how names stand in a row. Pure: tests/people-page.test.mts.

export type PeopleProblem = "email" | "closed" | "gone" | "taken" | "many" | "mail" | "failed";

export const WHY_NOT: Record<PeopleProblem, string> = {
  email: "That doesn't look like an email address.",
  closed: "Only the owner of a business on Team or Ultra can do this.",
  gone: "It was already done. Open this page again to see how it is now.",
  taken: "Somebody already signs in with this email, here or at another business. Use another email.",
  many: "That is many invites for one day. Try again tomorrow.",
  mail: "The email couldn't be sent. Try again in a few minutes.",
  failed: "Something went wrong on our side. Try again in a minute.",
};

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

export function initials(name: string): string {
  const parts = name.trim().split(/[\s-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** "Naledi", "Naledi and Thabo", "Naledi, Thabo and Zola"; `and` is "{a} and {b}" in the person's language. */
export function inARow(names: string[], and: string): string {
  if (names.length < 2) return names.join("");
  return put(and, { a: names.slice(0, -1).join(", "), b: names[names.length - 1] });
}

/** Puts names into words as they are: a name with a brace or a dollar sign changes nothing else. */
export const put = (words: string, values: Record<string, string>) => words.replace(/\{(\w+)\}/g, (all, key: string) => (Object.hasOwn(values, key) ? values[key] : all));
