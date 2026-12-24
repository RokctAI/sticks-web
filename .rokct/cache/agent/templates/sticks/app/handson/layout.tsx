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

// The frame around every page a signed-in person opens on usesticks.com: a
// header at every width, the public pages' own, the menu on the left (on a
// phone, in the header's menu) and the page beside it. For the people who run the platform and for businesses alike; what
// is in the menu depends on who signed in (./menu.ts). It lives in the Sticks
// block because the panel is the site's; each page in it comes from the SDK
// whose job it is (Ray 2026-12-22).

import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { Toaster } from "sonner";

import { signOut } from "@/app/(auth)/auth";

import { PanelFrame } from "./panel-frame";
import { PayAgain } from "./pay-again";
import { getPanel } from "./person";

// A signed-in person's own pages: never kept by a search engine.
export const metadata: Metadata = { title: "Sticks", robots: { index: false, follow: false } };

async function leave() {
  "use server";
  await signOut({ redirectTo: "/" });
}

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const { staff, email, site, pages } = await getPanel();
  return (
    <>
      <PanelFrame pages={pages} name={staff ? "" : site} email={email} leave={leave}>
        {!staff && (
          <Suspense fallback={null}>
            <PayAgain />
          </Suspense>
        )}
        {children}
      </PanelFrame>
      <Toaster richColors position="top-center" />
    </>
  );
}
