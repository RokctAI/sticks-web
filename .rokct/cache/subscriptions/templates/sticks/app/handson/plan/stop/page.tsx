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
// /handson/plan/stop: what stopping the plan means, and the button (queue item
// 835). The plan works until the paid days end, and PayFast takes nothing more.

import { Suspense } from "react";
import { redirect } from "next/navigation";

import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";

import { getPanel } from "../../person";
import { Facts, WorkHead, WorkLoading, WorkNone } from "../../work/parts";
import { REFUSALS } from "../../work/result";
import { readPlan } from "../plan";
import { StopPlan } from "../plan-press";
import { fullDay, planName } from "../words";

import "../plan.css";

async function Stop() {
  const p = await readPlan();
  if (typeof p === "string") return <WorkNone words={REFUSALS[p]} />;
  if (!p.can_change) return <WorkNone words={tx("Only the owner of the business can change the plan.")} />;
  if (p.pays_with !== "payfast" || p.next_plan || p.stops_on || !p.next_payment_on) redirect("/handson/plan");
  // the server ends it at PayFast two days before the payment, and that can't be undone
  const undo = Date.parse(p.next_payment_on) - Date.now() > 3 * 86400000;
  const day = fullDay(p.next_payment_on, currentLocale());
  return (
    <div className="work-form plan-form">
      <section className="hub-card work-card">
        <h2>{tx("{plan} works until {day}").replace("{plan}", planName(p.name, p.cycle)).replace("{day}", day)}</h2>
        <Facts
          facts={[
            { label: "You pay today", value: tx("Nothing") },
            { label: "Next payment", value: tx("None") },
          ]}
        />
        <p>{tx("After that day your Sticks stop. You can still sign in and read everything, but not change it.")}</p>
        <p className="hub-muted">{tx("Pay again whenever you like and it all opens again. We email you before anything is removed.")}</p>
      </section>
      <StopPlan name={planName(p.name, p.cycle)} />
      {undo && <p className="hub-muted">{tx("You can change your mind until two days before {day}.").replace("{day}", day)}</p>}
    </div>
  );
}

export default async function Page() {
  await getPanel(); // signed in, or on to the sign-in page
  return (
    <div className="work">
      <WorkHead title={tx("Stop my plan")} back={{ href: "/handson/plan", label: "Your plan" }} />
      <Suspense fallback={<WorkLoading />}>
        <Stop />
      </Suspense>
    </div>
  );
}
