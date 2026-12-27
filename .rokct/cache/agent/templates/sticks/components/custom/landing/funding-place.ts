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
  /** How many cards the list showed. */
  from: number;
  /** How far the held card or row was from the top of the window, in pixels. */
  y: number;
  /** When it was pressed. */
  at: number;
};

/** A page that takes longer than this is no longer the answer to that press. */
const FRESH_MS = 60_000;

/**
 * An address without its #part. The #part is for a visit with no script; a
 * move in place must not carry one, or Next may scroll to it.
 */
export function withoutPart(href: string): string {
  return href.split("#")[0];
}

/*
 * /funding is drawn by two routes behind one address (see funding-list.tsx).
 * Next in the browser doesn't know that. Asked for /funding?tenders=18 it
 * expects the first route, gets the second, asks again and then scrolls
 * whatever scroll={false} says; in Afrikaans it showed the first six again and
 * the press did nothing. So a move in place asks for the second route by its
 * own name, and the address bar gets the address people see.
 */
const SEEN = "/funding";
const DRAWN = "/funding/filtered";

/** The route that draws an address people see. */
export function drawnBy(address: string): string {
  return address.replace(/^\/funding(?=\?|$)/, DRAWN);
}

/** The address people see for a route. */
export function seenAs(address: string): string {
  return address.replace(/^\/funding\/filtered(?=\?|$)/, SEEN);
}

/** The address a move in place asks for, from a link people see: the route that draws it, without the #part. */
export function movedTo(href: string): string {
  return drawnBy(withoutPart(href));
}

/** What the address bar should say after a filter changed, or null when it says so already. */
export function addressAfter(here: string, part: string, list: string | null): string | null {
  return here === seenAs(here) ? null : `${seenAs(here)}${list ? `#${list}` : part}`;
}

/** The kept place, when this list on this address is what it was kept for. */
export function placeHere(place: FundingPlace | null, list: string, here: string): FundingPlace | null {
  return place && place.list === list && sameAddress(place.to, seenAs(here)) ? place : null;
}

/** Whether a place found again after a full page load is still the answer to that press. */
export function fresh(place: FundingPlace, now: number): boolean {
  return now >= place.at && now - place.at <= FRESH_MS;
}

/** Whether the cards that were asked for are on the page yet. */
export function arrived(place: FundingPlace, count: number): boolean {
  return place.card === null ? count < place.from : count > place.from;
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
