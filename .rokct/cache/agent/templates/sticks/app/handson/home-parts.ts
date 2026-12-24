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

// What the SDKs put on the signed-in home (Ray 2026-12-22), the way
// ./sidebar-client.tsx takes their menu lines: each part comes from the SDK
// whose job it is, and joins the home when that SDK joins the site. An
// `integrations` entry in its manifest puts one line under the marker.

import type { ReactNode } from "react";

import type { Figure } from "./home-view";

/** One thing that waits for this person and that no Stick asks: a row on the home under the Sticks' questions. */
export interface Attention {
  title: string;
  note: string;
  href: string;
  /** The words on the button. */
  go: string;
}

export interface HomePart {
  /** One figure each, the most important first. One that has no figure to give is left out. */
  figures?: () => Promise<Figure[]>;
  attention?: () => Promise<Attention | null>;
  /** Cards under the figures. */
  section?: () => Promise<ReactNode>;
  /** How many new things wait on a page, for the number beside it in the menu: { "/handson/control/errors": 2 }. */
  counts?: () => Promise<Record<string, number>>;
}

// Everything here is for the people who run the platform; ./page.tsx asks no part for anyone else.
// Do not remove or reformat the marker on the next line inside the array.
export const platformParts: (() => Promise<{ default: HomePart }>)[] = [
  // @rokct-sdk-home-start
  // @rokct-sdk-home-end
];

/** What one part gives, or null: a part that fails leaves only its own place empty. */
export async function from<T>(part: HomePart, give: (part: HomePart) => Promise<T> | undefined): Promise<T | null> {
  try {
    return (await give(part)) ?? null;
  } catch (e) {
    console.error("a part of the home was not read", e);
    return null;
  }
}

export const loadParts = () => Promise.all(platformParts.map(async (load) => (await load()).default));
