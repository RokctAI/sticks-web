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
// /handson/plan/change: pick another plan, see what it means, pay (queue item
// 706). A bigger plan starts on payment, and the days already paid for are added
// to it. A smaller plan starts when those days end. No money goes back.

import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";

import { count, money } from "../../home-format";
import { getPanel } from "../../person";
import { Facts, WorkHead, WorkLoading, WorkNone } from "../../work/parts";
import { REFUSALS } from "../../work/result";
import { readPlan, type Cycle, type MyPlan, type Offer } from "../plan";
import { creditsOf, fullDay, planName, roomOf } from "../words";
import { ChangeButton } from "./change-button";

import "../plan.css";

/** The plan with its offers, or why there is nothing to pick. */
async function offers(): Promise<MyPlan | string> {
  const p = await readPlan();
  if (typeof p === "string") return REFUSALS[p];
  if (!p.can_change) return "Only the owner of the business can change the plan.";
  if (p.pays_with !== "payfast" || p.next_plan || p.offers.length === 0) redirect("/handson/plan");
  return p;
}

const inIt = (o: Offer) => [o.credits ? tx("{n} credits a month").replace("{n}", count(o.credits)) : "", roomOf(o.storage_gb), o.tenders ? tx("tenders") : "", o.delivery ? tx("delivery") : ""].filter(Boolean).join(" · ");

function Price({ o, currency }: { o: Offer; currency: string }) {
  return (
    <strong>
      {money(o.price, currency)}
      <small>{tx(o.cycle === "Yearly" ? "/year" : "/pm")}</small>
    </strong>
  );
}

async function Pick({ cycle }: { cycle?: Cycle }) {
  const p = await offers();
  if (typeof p === "string") return <WorkNone words={p} />;
  const by = cycle ?? p.cycle;
  return (
    <>
      <nav className="work-tabs" aria-label={tx("How you pay")}>
        {(["Monthly", "Yearly"] as const).map((c) => (
          <Link key={c} href={`/handson/plan/change?by=${c === "Yearly" ? "year" : "month"}`} aria-current={by === c ? "true" : undefined}>
            {tx(c)}
          </Link>
        ))}
      </nav>
      <ul className="plan-offers">
        {p.offers
          .filter((o) => o.cycle === by)
          .map((o) =>
            o.starts === "current" ? (
              <li key={o.plan} className="hub-card plan-offer is-now">
                <b>{o.name}</b>
                <Price o={o} currency={p.currency} />
                <p>{inIt(o)}</p>
                <em>{tx("Your plan now")}</em>
              </li>
            ) : (
              <li key={o.plan}>
                <Link href={`/handson/plan/change?to=${encodeURIComponent(o.plan)}`} className="hub-card plan-offer">
                  <b>{o.name}</b>
                  <Price o={o} currency={p.currency} />
                  <p>{inIt(o)}</p>
                </Link>
              </li>
            ),
          )}
      </ul>
    </>
  );
}

const daysOf = (n: number) => tx(n === 1 ? "1 day" : "{n} days").replace("{n}", count(n));

/** The new plan's credits, and when they are fewer than now, how many it is now. */
function Fewer({ now, then }: { now: number | null; then: number }) {
  return (
    <>
      {creditsOf(then)}
      {now !== null && then < now && <small className="plan-now">{tx("You have {n} a month now").replace("{n}", count(now))}</small>}
    </>
  );
}

async function Confirm({ to }: { to: string }) {
  const p = await offers();
  if (typeof p === "string") return <WorkNone words={p} />;
  const o = p.offers.find((x) => x.plan === to && x.starts !== "current");
  if (!o) redirect("/handson/plan/change");
  const locale = currentLocale();
  const now = o.starts === "now";
  const pays = now && o.today > 0; // in the free days nothing is taken yet
  const name = planName(o.name, o.cycle);
  const mine = p.name === o.name && p.cycle === "Monthly" ? tx("{plan} by the month").replace("{plan}", p.name) : planName(p.name, p.cycle);
  return (
    <div className="work-form plan-form">
      <section className="hub-card work-card">
        <h2>{now ? tx("{plan} starts today").replace("{plan}", name) : tx("{plan} starts on {day}").replace("{plan}", name).replace("{day}", fullDay(o.starts_on, locale))}</h2>
        <Facts
          facts={[
            { label: "You pay today", value: pays ? money(o.today, p.currency) : tx("Nothing") },
            { label: pays ? "Next payment" : "First payment", value: `${fullDay(o.next_payment_on, locale)}, ${money(o.price, p.currency)}` },
          ]}
        />
        {(!now || o.days_added > 0) && (
          <p>
            {now
              ? tx("You still have {left} that you paid for on {plan}. We turn them into {added} on {new}.")
                  .replace("{left}", daysOf(o.days_left))
                  .replace("{plan}", mine)
                  .replace("{added}", daysOf(o.days_added))
                  .replace("{new}", name)
              : tx("You paid for {plan} until that day, so you keep it and everything in it until then.").replace("{plan}", mine)}
          </p>
        )}
      </section>
      <section className="hub-card work-card">
        <h2>{tx("What you get")}</h2>
        <Facts
          facts={[
            ...(o.credits ? [{ label: "Credits", value: <Fewer now={p.credits} then={o.credits} /> }] : []),
            ...(o.storage_gb ? [{ label: "Photos and files", value: roomOf(o.storage_gb) }] : []),
            { label: "Finds and drafts tenders", value: tx(o.tenders ? "Yes" : "No") },
            ...(o.delivery === undefined ? [] : [{ label: "Your own delivery platform", value: tx(o.delivery ? "Yes" : "No") }]),
          ]}
        />
        {!now && <p className="hub-muted">{tx("Nothing you have is deleted. Credits you bought stay yours.")}</p>}
      </section>
      <ChangeButton plan={o.plan} today={o.today} label={pays ? tx("Pay {price}").replace("{price}", money(o.today, p.currency)) : tx("Change to {plan}").replace("{plan}", name)} />
      <p className="hub-muted">
        {tx(pays ? "You pay on the page of PayFast, our payment company. We never see your card's number." : "PayFast, our payment company, asks for your card for the new plan. Nothing is taken today.")}
      </p>
    </div>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ by?: string; to?: string }> }) {
  await getPanel(); // signed in, or on to the sign-in page
  const { by, to } = await searchParams;
  return (
    <div className="work">
      <WorkHead title={tx("Change plan")} back={to ? { href: "/handson/plan/change", label: "All plans" } : { href: "/handson/plan", label: "Your plan" }} />
      <Suspense key={`${by}${to}`} fallback={<WorkLoading />}>
        {to ? <Confirm to={to} /> : <Pick cycle={by === "year" ? "Yearly" : by === "month" ? "Monthly" : undefined} />}
      </Suspense>
    </div>
  );
}
