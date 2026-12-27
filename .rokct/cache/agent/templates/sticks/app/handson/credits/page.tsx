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
// The business's credits (home, Credits used, or the card that says they are
// all used): what is left, when the plan brings new ones, and packs to buy for
// who doesn't want to wait. The app's top-up sheet, for the web.

import { Suspense } from "react";
import { RiCheckLine } from "@remixicon/react";

import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";

import { creditPacks, creditsNow, type CreditsNow } from "../engine";
import { count, dayMonth, money } from "../home-format";
import { PayFirst } from "../pay-again";
import { getPanel } from "../person";
import { getUnpaid } from "../unpaid";
import { WorkHead } from "../work/parts";
import { keptOrder } from "./order";
import { Packs } from "./packs";
import { Paid } from "./paid";

import "../home.css";
import "../answer/answer.css";
import "./credits.css";

function Left({ now, sale }: { now: CreditsNow & { balance: number }; sale: boolean }) {
  const day = now.renews_at ? dayMonth(now.renews_at, currentLocale()) : "";
  const none = now.balance <= 0;
  const said = none
    ? [
        tx("Your work so far is saved."),
        !sale
          ? day && tx("Your Sticks carry on by themselves on {day}, when your plan brings new credits.").replace("{day}", day)
          : day
            ? tx("Your Sticks carry on by themselves when you top up, or on {day} when your plan brings new credits.").replace("{day}", day)
            : tx("Your Sticks carry on by themselves when you top up."),
        ...(now.balance < 0 && day ? [tx("The last job used {n} more than you had. They come off your next credits.").replace("{n}", count(-now.balance))] : []),
      ]
    : [day ? tx("Your plan brings new credits on {day}.").replace("{day}", day) : ""];
  return (
    <section className="hub-card cr-left">
      <h2>{none ? tx("You have used all your credits") : tx("Credits left")}</h2>
      {!none && <p className="cr-n">{count(now.balance)}</p>}
      {!none && now.percent !== undefined && (
        <div className="cr-bar" aria-hidden="true">
          <i style={{ width: `${Math.max(2, 100 - now.percent)}%` }} />
        </div>
      )}
      <p className="hub-muted">{said.filter(Boolean).join(" ")}</p>
    </section>
  );
}

async function Credits() {
  const unpaid = await getUnpaid();
  if (unpaid) return <PayFirst unpaid={unpaid} words="Pay again first. Your plan brings new credits." />;
  const [now, packs] = await Promise.all([creditsNow(), creditPacks()]);
  if (now === "unreachable" || packs === "unreachable") {
    return <p className="hub-card ask-none">{tx("We couldn't reach your Sticks. Open this page again in a minute.")}</p>;
  }
  if (now === "none" || now.balance === undefined) return <p className="hub-card ask-none">{tx("Your credits aren't counted right now, so there is nothing to top up.")}</p>;
  const sale = packs === "none" ? [] : packs;
  return (
    <div className="cr-page">
      <Left now={{ ...now, balance: now.balance }} sale={sale.length > 0} />
      {sale.length > 0 ? (
        <Packs packs={sale.map((p) => ({ id: p.product_id, credits: count(p.credits), price: money(Number(p.web_price_zar), "ZAR") }))} />
      ) : (
        <p className="hub-card ask-none">{tx("Top-ups aren't on sale right now.")}</p>
      )}
    </div>
  );
}

export default async function CreditsPage({ searchParams }: { searchParams: Promise<{ paid?: string; left?: string }> }) {
  await getPanel(); // signed in, or on to the sign-in page
  const { paid, left } = await searchParams;
  const waits = paid === "1" && (await keptOrder()) !== null;
  return (
    <div className="home">
      <WorkHead title={tx("Credits")} back={{ href: "/handson", label: "Home" }} />
      {waits && <Paid />}
      {paid === "in" && (
        <p role="status" className="ask-sent">
          <RiCheckLine aria-hidden="true" />
          {tx("Your credits are in.")}
        </p>
      )}
      {left === "1" && <p role="status" className="cr-note">{tx("You left PayFast before paying. Nothing was charged.")}</p>}
      <Suspense fallback={<div className="shimmer ask-loading" aria-hidden="true" />}>
        <Credits />
      </Suspense>
    </div>
  );
}
