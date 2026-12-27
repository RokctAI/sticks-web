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
"use client";

// The packs on sale and the one button that goes to PayFast. The button
// shimmers until PayFast's page opens, so a second press buys nothing twice.

import { useEffect, useState } from "react";

import { tx } from "@/app/lib/i18n/phrases";
import { postTo } from "@/components/custom/post-to";

import { buy } from "./actions";

const PROBLEMS = {
  owner: "Only the owner of the business can buy credits.",
  failed: "The payment page didn't open, and nothing was charged. Try again.",
};

export function Packs({ packs }: { packs: { id: string; credits: string; price: string }[] }) {
  const [picked, setPicked] = useState(packs[0].id);
  const [going, setGoing] = useState(false);
  const [problem, setProblem] = useState<keyof typeof PROBLEMS | null>(null);
  // Back from PayFast with the browser's own button: the page is as it was left, so the button is let go.
  useEffect(() => {
    const back = () => setGoing(false);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  const pack = packs.find((p) => p.id === picked) ?? packs[0];
  const pay = async () => {
    setGoing(true);
    setProblem(null);
    const out = await buy(pack.id).catch(() => "failed" as const);
    if (typeof out !== "string") return postTo(out.url, out.fields);
    setProblem(out);
    setGoing(false);
  };
  return (
    <section className="hub-card cr-packs">
      <h2>{tx("Top up")}</h2>
      <p className="hub-muted">{tx("You pay once. What you buy stays yours until you use it, also when your plan renews.")}</p>
      <fieldset disabled={going}>
        <legend className="sr-only">{tx("Pick a pack")}</legend>
        {packs.map((p) => (
          <label key={p.id} className="cr-pack">
            <input type="radio" name="pack" value={p.id} checked={p.id === pack.id} onChange={() => setPicked(p.id)} />
            <span>{tx("{n} credits").replace("{n}", p.credits)}</span>
            <b>{p.price}</b>
          </label>
        ))}
      </fieldset>
      <button type="button" className={`cr-pay${going ? " is-sending" : ""}`} onClick={pay} disabled={going}>
        {tx("Pay {price}").replace("{price}", pack.price)}
      </button>
      {problem && (
        <p role="alert" className="ask-problem">
          {tx(PROBLEMS[problem])}
        </p>
      )}
      <p className="hub-muted cr-safe">{tx("You pay on the page of PayFast, our payment company. We never see your card's number.")}</p>
    </section>
  );
}
