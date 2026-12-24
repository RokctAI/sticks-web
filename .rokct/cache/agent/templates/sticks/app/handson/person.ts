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

// The signed-in person, as the panel needs them: read from the session once,
// here, so the menu and the home never disagree. Server only (auth()).
// Once per page: the frame and the page ask together, and a sign-in older than
// ten minutes costs a call to the server each time it is read.
// Callers: ./layout.tsx, ./page.tsx, ./answer.

import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { auth } from "@/app/(auth)/auth";
import { isPlatformStaff } from "@/app/(auth)/platform-staff";

import { pagesFor, type PanelPage } from "./menu";
import { sdkNavItems } from "./sidebar-client";

export interface Panel {
  staff: boolean;
  email: string;
  /** The address they signed in at: their business's own, or the platform's. */
  site: string;
  pages: PanelPage[];
}

export const getPanel = cache(async (): Promise<Panel> => {
  const user = (await auth())?.user as Record<string, any> | undefined;
  if (!user) redirect("/login");
  const staff = isPlatformStaff(user);
  return {
    staff,
    email: String(user.email ?? ""),
    site: String(user.siteName ?? "").replace(/^https?:\/\//, ""),
    pages: pagesFor(sdkNavItems, {
      staff,
      platformAdmin: user.platformAdmin === true,
      sdks: user.sdks,
    }),
  };
});
