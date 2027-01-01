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
// What a customer, a shop or a driver of a business sees in place of its pages:
// they have an account at it, and its plan, menu and Sticks are not theirs
// (Ray 2027-01-01, on a delivery business: "Tenant would just have access to
// sticks but it's merchant wont"). The server refuses them anyway; this says so
// in words. Caller: ./layout.tsx.

import type { ReactNode } from "react";

import { tx } from "@/app/lib/i18n/phrases";
import { HubTheme } from "@/components/custom/hub/hub-theme";
import { SticksHeader } from "@/components/custom/landing/sticks-landing.client";

import "@/components/custom/landing/sticks-landing.css";
import "@/components/custom/sticks-theme.css";
import "./home.css";
import "./panel.css";

/** The words with the business's name in them, which may still be on its way. */
function Words({ text, business }: { text: string; business: ReactNode }) {
  const [before, after = ""] = tx(text).split("{business}");
  return (
    <p>
      {before}
      {business}
      {after}
    </p>
  );
}

export function NotHere({ business, email, leave }: { business: ReactNode; email: string; leave: () => Promise<void> }) {
  return (
    <HubTheme className="panel sticks-theme min-h-dvh">
      <div className="stx panel-top">
        <SticksHeader person={{ pages: [], here: "", name: "", email, leave }} />
      </div>
      <main className="not-here">
        <section className="hub-card">
          <h1>{tx("Nothing here for this account")}</h1>
          <Words text="These pages are for the people who run {business}. To shop, sell or deliver there, use its own app or website." business={business} />
          <p className="hub-muted">{tx("You are signed in as {email}.").replace("{email}", email)}</p>
          <form action={leave}>
            <button type="submit" className="hub-btn">
              {tx("Sign out")}
            </button>
          </form>
        </section>
      </main>
    </HubTheme>
  );
}
