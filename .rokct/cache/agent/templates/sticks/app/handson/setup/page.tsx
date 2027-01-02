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

// /handson/setup: the questions a business's plan is made from (./setup.ts).

import { Suspense } from "react";

import { tx } from "@/app/lib/i18n/phrases";

import { InTheApp } from "../home-view";
import { PayFirst } from "../pay-again";
import { businessName, getPanel, PLATFORM_COMPANY } from "../person";
import { getUnpaid } from "../unpaid";
import { WorkHead, WorkLoading, WorkNone } from "../work/parts";
import { REFUSALS } from "../work/result";
import { readSetup } from "./setup";
import { SetupView } from "./setup-view";

async function Questions({ staff }: { staff: boolean }) {
  const [got, unpaid] = await Promise.all([readSetup(), staff ? null : getUnpaid()]);
  if (got === "closed") return <WorkNone words="Only the owner of a business sets it up." />;
  if (typeof got === "string") return <WorkNone words={REFUSALS[got]} />;
  if (unpaid) return <PayFirst unpaid={unpaid} words="Pay again to change this." />;
  return (
    <SetupView first={got}>
      <InTheApp words="Would you rather talk it through? Your chief of staff asks you the same in the Sticks app." />
    </SetupView>
  );
}

async function Name({ site }: { site: string }) {
  return <>{await businessName(site)}</>;
}

export default async function Page() {
  const { staff, site } = await getPanel(); // signed in, or on to the sign-in page
  return (
    <div className="work setup">
      <WorkHead title={tx("Set up this business")} />
      <p className="hub-muted setup-sub">{staff ? PLATFORM_COMPANY : <Suspense fallback={site}><Name site={site} /></Suspense>}</p>
      <Suspense fallback={<WorkLoading list />}>
        <Questions staff={staff} />
      </Suspense>
    </div>
  );
}
