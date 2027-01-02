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

// Turning the delivery platform on or off. Turning it off says first what stops
// and what stays.

import { useState, useTransition } from "react";

import { tx } from "@/app/lib/i18n/phrases";

import { turnDelivery } from "./actions";

const stops = (open: number) =>
  open === 0
    ? tx("New orders and sign-ups stop right away. Nothing is deleted, and you can turn it on again.")
    : open === 1
      ? tx("New orders and sign-ups stop right away. Your open order is still finished. Nothing is deleted, and you can turn it on again.")
      : tx("New orders and sign-ups stop right away. Your {n} open orders are still finished. Nothing is deleted, and you can turn it on again.").replace("{n}", String(open));

export function DeliverySwitch({ on, open }: { on: boolean; open: number }) {
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const turn = (to: boolean) => start(async () => setProblem((await turnDelivery(to))?.problem ?? ""));
  return (
    <div className="work-steps">
      {!on && (
        <button type="button" disabled={busy} className={`hub-btn${busy ? " is-busy" : ""}`} onClick={() => turn(true)}>
          {tx("Turn it on")}
        </button>
      )}
      {on && asking && (
        <div className="work-ask">
          <p>{stops(open)}</p>
          <button type="button" disabled={busy} className={`hub-btn${busy ? " is-busy" : ""}`} onClick={() => turn(false)}>
            {tx("Turn off the delivery platform")}
          </button>
        </div>
      )}
      {on && (
        <div className="work-quiet">
          <button type="button" disabled={busy} aria-expanded={asking} onClick={() => (setProblem(""), setAsking(!asking))}>
            {tx(asking ? "Keep it on" : "Turn it off")}
          </button>
        </div>
      )}
      {problem && !busy && (
        <p role="alert" className="work-problem">
          {tx(problem)}
        </p>
      )}
    </div>
  );
}
