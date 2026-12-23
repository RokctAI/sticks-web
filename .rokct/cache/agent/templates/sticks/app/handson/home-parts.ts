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

/** The next thing to look at when no Stick is asking anything. */
export interface Attention {
  title: string;
  note: string;
  href: string;
  /** The words on the button. */
  go: string;
}

export interface HomePart {
  /** Small cards, the most important first. One that has no figure to give leaves its card out. */
  figures?: () => Promise<Figure[]>;
  attention?: () => Promise<Attention | null>;
  /** A list under the cards. */
  section?: () => Promise<ReactNode>;
}

// Everything here is for the people who run the platform; ./page.tsx asks no part for anyone else.
// Do not remove or reformat the marker on the next line inside the array.
export const platformParts: (() => Promise<{ default: HomePart }>)[] = [
  // @rokct-sdk-home-start
  // @rokct-sdk-home-end
];
