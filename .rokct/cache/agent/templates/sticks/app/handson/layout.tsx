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

import { sticksHome, teams } from "./engine";
import { from, loadParts } from "./home-parts";
import { StickFace } from "./home-view";
import { HOME, PEOPLE, SETUP, type PanelPage } from "./menu";
import type { MenuSpace } from "./menu-parts";
import { NotHere } from "./not-here";
import { PanelFrame } from "./panel-frame";
import { beforePaint, keyOf } from "./panes";
import { PayAgain } from "./pay-again";
import { hasPeople } from "./people/people";
import { businessName, getPanel, PLATFORM_COMPANY } from "./person";
import { inMenu } from "./setup/questions";
import { setupWaits } from "./setup/setup";
import { lookOf } from "./stick-look";
import { getUnpaid, quotesLeft } from "./unpaid";

// A signed-in person's own pages: never kept by a search engine.
export const metadata: Metadata = { title: "Sticks", robots: { index: false, follow: false } };

async function leave() {
  "use server";
  await signOut({ redirectTo: "/" });
}

/** The numbers beside the menu's pages: the questions that wait, and what the SDKs count. The page doesn't wait for them. */
async function countsOf(staff: boolean): Promise<Record<string, number>> {
  const [home, ...parts] = await Promise.all([
    sticksHome(),
    ...(staff ? (await loadParts()).map((part) => from(part, (p) => p.counts?.())) : []),
  ]);
  return Object.assign({ [HOME.href]: typeof home === "string" ? 0 : home.waiting.count }, ...parts);
}

/** Their Sticks for the menu, by business; a stopped business has none at work. */
async function sticksOf(stopped: Promise<boolean>): Promise<MenuSpace[]> {
  const [got, none] = await Promise.all([teams(), stopped]);
  if (!got || none) return [];
  return got.teams.map(({ id, name, sticks }) => ({
    id,
    name,
    sticks: sticks.map((s) => ({ id: s.id, name: s.name, role: s.role, state: s.state, unread: s.unread, face: <StickFace look={lookOf(s)} id={`menu-${s.id}`} state={s.state} /> })),
  }));
}

/** The pages that only the server knows this person has. A stopped business changes nothing, so it isn't set up either. */
async function laterPages(staff: boolean): Promise<PanelPage[]> {
  const [setup, people] = await Promise.all([
    Promise.all([setupWaits(), staff ? null : getUnpaid()]).then(([w, unpaid]) => !unpaid && inMenu(w), () => false),
    staff ? false : hasPeople().catch(() => false),
  ]);
  return [...(setup ? [SETUP] : []), ...(people ? [PEOPLE] : [])];
}

/** Whose pages these are, by name; the address stands there until the name comes. */
async function Business({ site }: { site: string }) {
  return <>{await businessName(site)}</>;
}

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const panel = await getPanel();
  const { staff, email, site, pages, worksHere } = panel;
  const company = staff ? (
    PLATFORM_COMPANY
  ) : (
    <Suspense fallback={site}>
      <Business site={site} />
    </Suspense>
  );
  if (!staff && !worksHere) return <NotHere business={company} email={email} leave={leave} />;
  const counts = countsOf(staff).catch(() => ({}));
  // Asked beside the page, so that it comes into the menu a moment later and holds nothing up.
  const later = laterPages(staff);
  const left = staff ? Promise.resolve(null) : getUnpaid().then(quotesLeft);
  const sticks = sticksOf(staff ? Promise.resolve(false) : getUnpaid().then((u) => !!u)).catch(() => []);
  const paneKey = keyOf(email);
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: beforePaint(paneKey) }} />
      <PanelFrame pages={pages} later={later} quotesLeft={left} name={staff ? "" : company} company={company} email={email} counts={counts} sticks={sticks} paneKey={paneKey} leave={leave}>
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
