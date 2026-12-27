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
// Where PayFast sends the browser back after a pack of credits, whether it was
// bought here or in the app, and also when someone leaves PayFast without
// paying (?left=1). Who bought it here goes on to their credits. Who came from
// the app may not be signed in on this browser, so they read what comes next.

import { redirect } from "next/navigation";

import { tx } from "@/app/lib/i18n/phrases";
import { SiteShell } from "@/components/custom/site-shell";

import { keptOrder } from "../../handson/credits/order";

export default async function CreditsPaidPage({ searchParams }: { searchParams: Promise<{ left?: string }> }) {
  const left = (await searchParams).left === "1";
  if (await keptOrder()) redirect(left ? "/handson/credits?left=1" : "/handson/credits?paid=1");
  return (
    <SiteShell>
      <div className="sx-card-page">
        <p className="sx-auth-kicker">{tx("Credits")}</p>
        <h1 className="sx-auth-h">{tx(left ? "You haven't paid" : "Thanks, that's done")}</h1>
        <p className="sx-auth-sub">
          {tx(left ? "Nothing was charged. Go back to the Sticks app to pick a pack again." : "Go back to the Sticks app. Your credits show up there by themselves.")}
        </p>
      </div>
    </SiteShell>
  );
}
