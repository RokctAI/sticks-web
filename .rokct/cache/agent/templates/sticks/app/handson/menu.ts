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

// Which panel pages a person sees (Ray 2026-12-22, on usesticks.com: "It's not
// only for me though it's for me and tenants"). One sign-in, one panel: the
// people who run the platform see the platform's pages, a business sees only
// the pages of the SDKs its plan gives it. Pure, so tests/panel-menu.test.mts
// runs it on its own. The menu only leaves links out: the pages themselves
// are closed by their own layout, auth_sdk's middleware and the server.

import { routeAllowed, type SdkList } from "@/components/custom/nav/sdk-access";

/** A page of the panel, as an SDK's manifest declares it. */
export interface PanelPage {
  href: string;
  label: string;
  /** What a business's home offers to add at once, e.g. { href: "/handson/quotes/new", label: "New quote" }. */
  add?: Add;
}

export interface Add {
  href: string;
  label: string;
  /** What a business whose plan isn't paid can still do with it: some "quotes", or nothing before it pays ("pay"). Without
   *  it the home leaves the offer out then. */
  unpaid?: "quotes" | "pay";
}

export const HOME: PanelPage = { href: "/handson", label: "Home" };

/** Where a Stick opens: beside the home. */
export const stickHref = (id: string) => `${HOME.href}?${new URLSearchParams({ stick: id })}`;

/** Only for the owner of a business that can have people, which the server knows (./people/people.ts). */
export const PEOPLE: PanelPage = { href: "/handson/people", label: "People" };

/** Only for the owner, until their plan has every answer (./setup/setup.ts). */
export const SETUP: PanelPage = { href: "/handson/setup", label: "Set up this business" };

export interface PanelPerson {
  /** They run the platform (auth_sdk platform-staff.ts), and work in its own business too (./own-space.ts). */
  staff: boolean;
  /** The SDKs the business's plan gives it (session.user.sdks). */
  sdks?: SdkList;
}

const PLATFORM_PAGES = "/handson/control";

/** The platform's own pages, whichever SDK they come from. */
export function isPlatformPage(href: string): boolean {
  return href === PLATFORM_PAGES || href.startsWith(`${PLATFORM_PAGES}/`);
}

/** The pages this person can open, in the order the SDKs were composed. */
export function pagesFor(pages: readonly PanelPage[], person: PanelPerson): PanelPage[] {
  return pages.filter(({ href }) =>
    isPlatformPage(href)
      ? person.staff
      : routeAllowed(person.sdks, href),
  );
}

/** The menu in its two parts, each with its pages; a part with none is left out. */
export function partsOf(pages: readonly PanelPage[]): { key: "business" | "platform"; label: string; pages: PanelPage[] }[] {
  return [
    { key: "business" as const, label: "Business", pages: pages.filter((p) => !isPlatformPage(p.href)) },
    { key: "platform" as const, label: "Platform", pages: pages.filter((p) => isPlatformPage(p.href)) },
  ].filter((part) => part.pages.length > 0);
}

/** The lists that take words to look for in their address (?search=). */
const SEARCHED = ["/handson/customers", "/handson/quotes", "/handson/invoices", "/handson/products"];

export interface Hit {
  href: string;
  /** page: opens it. add: makes something new. find: looks for the typed words in that list. */
  kind: "page" | "add" | "find";
  label: string;
}

/** What "Search anything" offers for the typed words: pages and new things by their name, then each list that can be searched. */
export function hitsFor(pages: readonly PanelPage[], typed: string, say: (words: string) => string = (w) => w): Hit[] {
  const words = typed.trim().toLowerCase();
  const fits = (label: string) => label.toLowerCase().split(/\s+/).some((w) => w.startsWith(words)) || label.toLowerCase().startsWith(words);
  const all: Hit[] = [
    ...pages.map((p) => ({ href: p.href, kind: "page" as const, label: say(p.label) })),
    ...pages.flatMap((p) => (p.add ? [{ href: p.add.href, kind: "add" as const, label: say(p.add.label) }] : [])),
  ];
  if (!words) return all;
  const lists = pages.filter((p) => SEARCHED.includes(p.href));
  return [
    ...all.filter((h) => fits(h.label)),
    ...lists.map((p) => ({ href: `${p.href}?${new URLSearchParams({ search: typed.trim().slice(0, 100) })}`, kind: "find" as const, label: say(p.label) })),
  ];
}

/** What the home offers to add, with a note on each while the plan isn't paid. quotesLeft: null for a business that pays. */
export function addsFor(pages: readonly PanelPage[], quotesLeft: number | null): (Add & { note?: string })[] {
  const adds = pages.flatMap((p) => p.add ?? []);
  if (quotesLeft === null) return adds;
  return adds
    .filter((a) => a.unpaid)
    .map((a) => ({ ...a, note: a.unpaid === "quotes" && quotesLeft > 0 ? "{n} left" : "Pay again first" }));
}

/** The menu entry of the page at this path: the longest one that holds it. */
export function currentPage(pages: readonly PanelPage[], path: string): string | null {
  return pages
    .map((page) => page.href)
    .filter((href) => path === href || path.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0] ?? null;
}
