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

// What a business whose plan has stopped reads, by how it stands. Pure, so
// tests/unpaid-words.test.mts runs it on its own.

/** The link to pay again, when it is one of this site's own pages. */
export function payAgainPath(url: unknown): string | null {
  if (typeof url !== "string" || !URL.canParse(url)) return null;
  const { pathname, search } = new URL(url);
  return pathname === "/card" && search.startsWith("?t=") ? pathname + search : null;
}

export interface Standing {
  by_hand: boolean;
  closes_on: string | null;
  deletes_on: string | null;
  cleared: boolean;
}

/** The card over every page: {day} is filled in by the page. */
export function standingWords(u: Standing): { title: string; words: string; day: string | null } {
  if (u.closes_on) {
    return u.by_hand
      ? { title: "Your account closes on {day}", words: "Your export comes by email. Write to us before then if you want to stay.", day: u.closes_on }
      : { title: "Your account closes on {day}", words: "Your export comes by email. Pay before then and nothing is deleted.", day: u.closes_on };
  }
  if (u.by_hand) return { title: "Your plan is on hold", words: "Write to us to open it again.", day: null };
  if (u.cleared) return { title: "Your plan isn't paid", words: "Your business's data was deleted. Pay again to start again.", day: null };
  if (u.deletes_on) return { title: "Your plan isn't paid", words: "Your business's data is deleted on {day}. Pay before then to keep it.", day: u.deletes_on };
  return { title: "Your plan isn't paid", words: "Pay again to keep your business open.", day: null };
}
