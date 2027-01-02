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
// /handson/plan: the business's own plan (queue item 349). What it has, what it
// pays next, what it paid so far, and the way to another plan (item 706).

import { Suspense } from "react";
import Link from "next/link";

import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";

import { money } from "../home-format";
import { getPanel } from "../person";
import { cash } from "../work/amounts";
import { Facts, StateTag, WorkDone, WorkHead, WorkLoading, WorkNone, type State } from "../work/parts";
import { REFUSALS } from "../work/result";
import { readDelivery, type Delivery } from "./delivery/delivery";
import { KeepPlan } from "./plan-press";
import { readPlan, type MyPlan } from "./plan";
import { creditsOf, fullDay, planName, priceOf, roomOf } from "./words";

import "./plan.css";

const STATES: Record<MyPlan["state"], State> = {
  paid: { label: "Paid", tone: "go" },
  trial: { label: "Free trial", tone: "go" },
  unpaid: { label: "Not paid", tone: "wait" },
  free: { label: "Free", tone: "go" },
};

const DONE: Record<string, string> = {
  changed: "Your new plan is on.",
  planned: "Saved. Nothing was taken today.",
  stopped: "Saved. Nothing more will be taken.",
  kept: "Saved. You keep the plan you have.",
  left: "You left PayFast before paying. Nothing was taken and your plan is the same.",
};

function PlanCard({ p, delivery, locale }: { p: MyPlan; delivery: Delivery | null; locale: string }) {
  const next = p.next_plan;
  const pays = p.pays_with === "payfast" ? tx("Card, by PayFast") : p.pays_with === "google_play" ? tx("Google Play") : "";
  return (
    <section className="hub-card work-card">
      <div className="work-top">
        <h2>{planName(p.name, p.cycle)}</h2>
        <StateTag {...STATES[p.state]} />
      </div>
      <p className="work-figure plan-figure">
        {p.state === "free" ? tx("Free") : <>{money(p.price, p.currency)}<small>{tx(p.cycle === "Yearly" ? "/year" : "/pm")}</small></>}
      </p>
      <Facts
        facts={[
          ...(p.next_payment_on && p.state !== "free"
            ? [{ label: p.state === "trial" ? "First payment" : "Next payment", value: `${fullDay(p.next_payment_on, locale)}${next ? `, ${money(p.next_price ?? p.price, p.currency)}` : ""}` }]
            : []),
          ...(pays ? [{ label: "You pay with", value: pays }] : []),
          ...(p.credits ? [{ label: "Credits", value: <Link href="/handson/credits">{creditsOf(p.credits)}</Link> }] : []),
          ...(p.storage_gb ? [{ label: "Photos and files", value: roomOf(p.storage_gb) }] : []),
          ...(delivery ? [{ label: "Delivery platform", value: <Link href="/handson/plan/delivery">{tx(delivery.on ? "On" : "Off")}</Link> }] : []),
        ]}
      />
      {next && (
        <div className="plan-next">
          <b>{tx("{plan} starts on {day}.").replace("{plan}", planName(next.name, next.cycle)).replace("{day}", fullDay(next.starts_on, locale))}</b>
          <p>{tx("Until then you keep {plan} and everything in it.").replace("{plan}", p.name)}</p>
        </div>
      )}
      {p.stops_on && (
        <div className="plan-next">
          <b>{tx("{plan} stops on {day}.").replace("{plan}", planName(p.name, p.cycle)).replace("{day}", fullDay(p.stops_on, locale))}</b>
          <p>{tx("Nothing more is taken. Until then you keep everything in it.")}</p>
        </div>
      )}
      {p.pays_with === "google_play" ? (
        <>
          <p className="hub-muted">{tx("You bought this plan in the app, so Google Play is where you change it.")}</p>
          {p.manage_url && (
            <a href={p.manage_url} className="hub-btn hub-btn-quiet">
              {tx("Open Google Play")}
            </a>
          )}
        </>
      ) : p.state === "unpaid" || p.state === "free" ? null : !p.can_change ? (
        <p className="hub-muted">{tx("Only the owner of the business can change the plan.")}</p>
      ) : p.can_keep ? (
        <KeepPlan name={p.name} />
      ) : next || p.offers.length === 0 ? null : (
        <div className="plan-ways">
          <Link href="/handson/plan/change" className="hub-btn">
            {tx("Change plan")}
          </Link>
          {!p.stops_on && (
            <Link href="/handson/plan/stop" className="plan-stop">
              {tx("Stop my plan")}
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

function Paid({ p, locale }: { p: MyPlan; locale: string }) {
  return (
    <section className="hub-card work-card">
      <h2>{tx("What you paid")}</h2>
      {p.payments.length === 0 ? (
        <p className="hub-muted">{tx("Nothing yet.")}</p>
      ) : (
        <ul className="work-lines">
          {p.payments.map((x) => (
            <li key={`${x.paid_on}-${x.amount}-${x.refund ? "r" : ""}`}>
              <b>{fullDay(x.paid_on, locale)}</b>
              <strong>{cash(x.amount, x.currency)}</strong>
              <small>{x.refund ? tx("Given back to you") : planName(x.plan, x.cycle)}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

async function Plan({ done }: { done?: string }) {
  const [p, delivery] = await Promise.all([readPlan(), readDelivery()]);
  if (typeof p === "string") return <WorkNone words={REFUSALS[p]} />;
  const locale = currentLocale();
  return (
    <>
      {done && DONE[done] && <WorkDone words={tx(DONE[done])} />}
      <div className="work-record">
        <div className="work-main">
          <PlanCard p={p} delivery={delivery} locale={locale} />
        </div>
        <div className="work-side">
          <Paid p={p} locale={locale} />
        </div>
      </div>
    </>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  await getPanel(); // signed in, or on to the sign-in page
  const { done } = await searchParams;
  return (
    <div className="work">
      <WorkHead title={tx("Your plan")} />
      <Suspense key={done} fallback={<WorkLoading />}>
        <Plan done={done} />
      </Suspense>
    </div>
  );
}
