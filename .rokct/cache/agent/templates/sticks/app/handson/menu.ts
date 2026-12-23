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
  add?: { href: string; label: string };
}

export interface PanelPerson {
  /** They run the platform (auth_sdk platform-staff.ts). */
  staff: boolean;
  /** Signed in at the platform address on the one site, so they are in no business. */
  platformAdmin: boolean;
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
      : !person.platformAdmin && routeAllowed(person.sdks, href),
  );
}

/** The menu entry of the page at this path: the longest one that holds it. */
export function currentPage(pages: readonly PanelPage[], path: string): string | null {
  return pages
    .map((page) => page.href)
    .filter((href) => path === href || path.startsWith(`${href}/`))
    .sort((a, b) => b.length - a.length)[0] ?? null;
}
