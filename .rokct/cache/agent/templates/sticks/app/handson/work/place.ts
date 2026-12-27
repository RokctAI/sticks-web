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

// What the address of a work page asks for. Pure, so tests/work-pages.test.mts runs it on its own.

/** The list, a new record, one record, or a change to it: /handson/quotes, /new, /SAL-QTN-1 and /SAL-QTN-1/edit. */
export function placeOf(at: string[] | undefined): { page: "list" | "new" | "record" | "edit"; name?: string } | null {
  const [first, second, ...rest] = (at ?? []).map((part) => decodeURIComponent(part));
  if (rest.length) return null;
  if (!first) return { page: "list" };
  if (first === "new" && !second) return { page: "new" };
  if (!second) return { page: "record", name: first };
  return second === "edit" ? { page: "edit", name: first } : null;
}

/** 23 minutes past 9 on that day, as the server writes it (2026-12-23T09:23 or with a space), without a time zone. */
export const clockOf = (at?: string | null) => /[T ](\d\d:\d\d)/.exec(at ?? "")?.[1] ?? "";
