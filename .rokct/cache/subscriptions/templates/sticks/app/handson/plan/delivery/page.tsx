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
// /handson/plan/delivery: the business's own delivery platform, on or off, and
// how the apps look that its customers, shops and drivers get.

import { Suspense } from "react";

import { tx } from "@/app/lib/i18n/phrases";

import { getPanel } from "../../person";
import { Facts, WorkDone, WorkHead, WorkLoading, WorkNone } from "../../work/parts";
import { readDelivery, readLogo, readLook } from "./delivery";
import { DeliverySwitch } from "./delivery-switch";
import { LookForm } from "./look-form";

import "../plan.css";

const DONE: Record<string, string> = {
  on: "Your delivery platform is on.",
  off: "Your delivery platform is off. Nothing was deleted.",
  look: "Saved. Your choices are ready for when your apps are made.",
};

async function Delivery({ done }: { done?: string }) {
  const d = await readDelivery();
  if (!d) return <WorkNone words="This comes with Team and Ultra, and only who runs the business sees it." />;
  const [look, logo] = d.on ? await Promise.all([readLook(), readLogo()]) : [null, null];
  return (
    <>
      {done && DONE[done] && <WorkDone words={tx(DONE[done])} />}
      <div className="work-record">
        <div className="work-main">
          <section className="hub-card work-card">
            <h2>{tx("Run a delivery platform")}</h2>
            <p className="hub-muted">
              {tx(d.on ? "Shops, drivers and customers can join, and customers can order." : "Shops and drivers join you, and customers order from those shops. Nobody can join or order until you turn this on.")}
            </p>
            {d.shops !== undefined && (
              <Facts
                facts={[
                  { label: "Shops", value: d.shops },
                  { label: "Drivers", value: d.drivers ?? 0 },
                  { label: "Open orders", value: d.open_orders ?? 0 },
                ]}
              />
            )}
            {d.may_switch ? <DeliverySwitch key={String(d.on)} on={d.on} open={d.open_orders ?? 0} /> : <p className="hub-muted">{tx("Only the owner of the business can turn this on or off.")}</p>}
          </section>
        </div>
        {look && (
          <div className="work-side">
            <LookForm key={`${look.name}|${look.line}|${look.colour}|${look.icon}`} look={look} logo={logo} />
          </div>
        )}
      </div>
    </>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  await getPanel(); // signed in, or on to the sign-in page
  const { done } = await searchParams;
  return (
    <div className="work">
      <WorkHead title={tx("Delivery platform")} back={{ href: "/handson/plan", label: "Your plan" }} />
      <Suspense key={done} fallback={<WorkLoading />}>
        <Delivery done={done} />
      </Suspense>
    </div>
  );
}
