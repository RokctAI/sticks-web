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

// Where a person was in a /funding list when they pressed "Show more" or
// "Show less". The rules only, with no page in them, so
// tests/funding-place.test.mts runs them under node.

/** What is kept while the next page comes. */
export type FundingPlace = {
  /** The list: tenders, grants or equity. */
  list: string;
  /** The address asked for, without its #part. */
  to: string;
  /** The card held still (its place in the list), or null for the row of buttons. */
  card: number | null;
  /** How far that was from the top of the window, in pixels. */
  y: number;
  /** When it was pressed. */
  at: number;
};

/** A page that takes longer than this is no longer the answer to that press. */
const FRESH_MS = 60_000;

/**
 * An address without its #part. Next scrolls to a #part even when a link says
 * scroll={false}, as soon as the next page is ready before the press (Ray
 * 2026-12-22: "why it takes me to top of the list?"), so no in-place move may
 * carry one. The #part stays on the link itself, for a visit with no script.
 */
export function withoutPart(href: string): string {
  return href.split("#")[0];
}

/** The kept place, when this list on this address is what it was kept for. */
export function placeHere(place: FundingPlace | null, list: string, here: string, now: number): FundingPlace | null {
  if (!place || place.list !== list || now - place.at > FRESH_MS || now < place.at) return null;
  return sameAddress(place.to, here) ? place : null;
}

function sameAddress(a: string, b: string): boolean {
  const [pathA, queryA = ""] = a.split("?");
  const [pathB, queryB = ""] = b.split("?");
  const sorted = (q: string) => {
    const p = new URLSearchParams(q);
    p.sort();
    return p.toString();
  };
  return pathA === pathB && sorted(queryA) === sorted(queryB);
}

/** The first card a press on "Show more" adds has this id: the 7th tender is tenders-7. */
export function cardPart(list: string, index: number): string {
  return `${list}-${index + 1}`;
}
