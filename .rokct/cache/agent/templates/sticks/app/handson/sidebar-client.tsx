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

// The panel's pages, one line per page. Every SDK a site composes puts its own
// line under the marker (an `integrations` entry in its manifest, aimed at
// this path), so a page joins the menu and the panel's home when its SDK
// joins the site, and nothing here is edited by hand. The layout decides
// which of them a person sees (./menu.ts).

import type { PanelPage } from "./menu";

// Do not remove or reformat the marker on the next line inside the array.
export const sdkNavItems: PanelPage[] = [
  // @rokct-sdk-nav-start
  // @rokct-sdk-nav-end
];
