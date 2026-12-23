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

// The words and the button of usesticks.com/card (see page.tsx). The button asks the hub for PayFast's checkout and
// posts its fields to PayFast, as the sign-up does for a paid plan (register-view.tsx).

"use client";

import { useState } from "react";

import { tx } from "@/app/lib/i18n/phrases";
import { STICKS_PRICING, fill, moneyText, pricePer } from "@/components/custom/landing/sticks-landing-config";

import { cardCheckout, type CardInfo, type PayAgainInfo } from "./card-actions";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2027-01-17" -> "17 Jan 2027". */
export function cardDay(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : (iso ?? "");
}

/** "R20" from the hub's price and currency. */
export function cardMoney(price: string, currency: string): string {
  const n = Number(price);
  return Number.isFinite(n)
    ? moneyText(n, currency || "ZAR", n % 1 ? 2 : 0)
    : `${currency} ${price}`;
}

/** "R20/pm" from the hub's price, currency and cycle. */
export function cardPrice(price: string, currency: string, cycle: string): string {
  return pricePer(cardMoney(price, currency), tx(cycle === "Yearly" ? STICKS_PRICING.per.Year : STICKS_PRICING.per.Month));
}

function post(url: string, fields: Record<string, string>) {
  const f = document.createElement("form");
  f.method = "POST";
  f.action = url;
  for (const [k, v] of Object.entries(fields)) {
    const i = document.createElement("input");
    i.type = "hidden";
    i.name = k;
    i.value = v;
    f.appendChild(i);
  }
  document.body.appendChild(f);
  f.submit();
}

/** What the page says for each kind of link: its words, the two facts, the button and the small print. */
function wordsFor(info: Exclude<CardInfo, { ok: false }>) {
  if (info.pay_again) return payAgainWords(info);
  return {
    title: info.ended ? "Bring your Sticks back" : "Keep your Sticks",
    intro: info.ended
      ? fill(tx("Your free {plan} time ended on {day}. Save a card to carry on."), { plan: info.plan, day: cardDay(info.free_until) })
      : fill(tx("Your free {plan} time ends on {day}. Save a card to keep it."), { plan: info.plan, day: cardDay(info.free_until) }),
    today: tx("Nothing is charged"),
    next: { label: tx("First charge"), day: cardDay(info.first_charge_on) },
    button: tx("Save my card"),
    notes: [CARD_NOTE],
  };
}

const CARD_NOTE = "Your card goes straight to PayFast, our payment company. We never see its number.";

function payAgainWords(info: PayAgainInfo) {
  const today = cardMoney(info.price, info.currency);
  return {
    title: info.closed ? "Bring your Sticks back" : "Keep your Sticks",
    intro: fill(
      tx(info.closed ? "Your {plan} plan isn't paid, so nothing can be changed. Pay now and your business opens again." : "Your {plan} plan isn't paid. Pay now and everything keeps working."),
      { plan: info.plan },
    ),
    today,
    next: { label: tx("After that"), day: "" },
    button: fill(tx("Pay {price}"), { price: today }),
    notes: ["This card replaces the one you paid with before.", CARD_NOTE],
  };
}

export function CardView({ t, info }: { t: string; info: CardInfo }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!info.ok) {
    const [title, body] =
      info.reason === "saved"
        ? ["Your card is already saved", "There is nothing more to do. Your Sticks keep working."]
        : info.reason === "paid"
        ? ["Your plan is paid", "There is nothing more to do. Your Sticks keep working."]
        : info.reason === "ended"
          ? ["This account is closed", "Sign up again on usesticks.com to start a new one."]
          : info.reason === "service_unavailable"
            ? ["We can't open this right now", "Please try the link again in a few minutes."]
            : ["This link no longer works", "It was used or replaced by a newer email. Use the newest email we sent you."];
    return (
      <div className="sx-card-page">
        <p className="sx-auth-kicker">{tx("Your plan")}</p>
        <h1 className="sx-auth-h">{tx(title)}</h1>
        <p className="sx-auth-sub">{tx(body)}</p>
      </div>
    );
  }

  const words = wordsFor(info);
  const price = cardPrice(info.price, info.currency, info.cycle);
  const go = async () => {
    setBusy(true);
    setError("");
    const out = await cardCheckout(t);
    if (out.ok) {
      post(out.payment.url, out.payment.fields);
      return;
    }
    setBusy(false);
    setError(tx("We couldn't open the payment page. Please try again."));
  };

  return (
    <div className="sx-card-page">
      <p className="sx-auth-kicker">{info.business}</p>
      <h1 className="sx-auth-h">{tx(words.title)}</h1>
      <p className="sx-auth-sub">{words.intro}</p>
      <dl className="sx-card-facts">
        <div>
          <dt>{tx("Today")}</dt>
          <dd>{words.today}</dd>
        </div>
        <div>
          <dt>{words.next.label}</dt>
          <dd>
            <span className="sx-price">{price}</span>
            {words.next.day && ` · ${words.next.day}`}
          </dd>
        </div>
      </dl>
      <button className="sx-submit" type="button" onClick={go} disabled={busy}>
        {words.button}
      </button>
      {error && (
        <p className="sx-error" role="alert">
          {error}
        </p>
      )}
      {words.notes.map((note) => (
        <p key={note} className="sx-card-note">
          {tx(note)}
        </p>
      ))}
    </div>
  );
}
