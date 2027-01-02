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

// The VAT number: typed once, changed when it was wrong, taken off when the
// business is no longer registered. Only the owner may. from: the day from which
// it counts, so that a sale written down for an earlier day has no VAT (agent
// queue item 1292); undefined from a server that doesn't know it, and then the
// box for it isn't there.

import { useState, useTransition, type FormEvent } from "react";

import { tx } from "@/app/lib/i18n/phrases";

import { saveVatNumber } from "./actions";

export function VatNumber({ number, country, mayChange, from }: { number: string; country: string; mayChange: boolean; from?: string }) {
  const [open, setOpen] = useState<"change" | "off" | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const save = (typed: string, day?: string) => {
    setProblem("");
    start(async () => {
      const out = await saveVatNumber(typed, number, day);
      if (out?.problem) setProblem(out.problem);
    });
  };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (open === "off") return save("");
    const form = new FormData(e.currentTarget);
    const typed = String(form.get("number") ?? "").trim();
    if (!typed) return setProblem(tx("Type your VAT number first."));
    save(typed, from === undefined ? undefined : String(form.get("from") ?? ""));
  };

  if (!mayChange) {
    return (
      <section className="hub-card work-card">
        <p>{tx("Only the owner of the business can change the VAT number.")}</p>
      </section>
    );
  }
  const typing = !number || open === "change";
  return (
    <section className="hub-card work-card">
      {number && (
        <div className="work-steps">
          <button type="button" disabled={busy} aria-expanded={open === "change"} className="hub-btn hub-btn-quiet" onClick={() => (setProblem(""), setOpen(open === "change" ? null : "change"))}>
            {tx(from === undefined ? "Change the number" : "Change the number or the day")}
          </button>
        </div>
      )}
      {(typing || open === "off") && (
        <form onSubmit={submit} onChange={() => setProblem("")} className={number ? "work-ask" : "work-fields"} key={open} noValidate>
          {typing ? (
            <>
              <div className="work-field">
                <label htmlFor="vat-number">{tx("Your VAT number")}</label>
                <input id="vat-number" name="number" inputMode={country === "South Africa" ? "numeric" : undefined} maxLength={40} defaultValue={number} autoComplete="off" className="hub-input" />
                <small>{tx(country === "South Africa" ? "10 digits, and the first one is a 4. It is on your VAT letter from SARS." : "Type it as it stands on your registration.")}</small>
              </div>
              {from !== undefined && (
                <div className="work-field">
                  <label htmlFor="vat-from">{tx("Registered for VAT since")}</label>
                  <input id="vat-from" name="from" type="date" defaultValue={from} className="hub-input" />
                  <small>{tx("The day on the same letter. What you write down for an earlier day gets no VAT. If you don't know it, leave it empty.")}</small>
                </div>
              )}
            </>
          ) : (
            <p>{tx("New quotes and invoices won't have VAT on them any more. What you confirmed before stays as it is.")}</p>
          )}
          <button type="submit" disabled={busy} className={`hub-btn${busy ? " is-busy" : ""}`}>
            {tx(!typing ? "Take the number off" : number && from !== undefined ? "Save" : "Save the number")}
          </button>
        </form>
      )}
      {problem && !busy && (
        <p role="alert" className="work-problem">
          {tx(problem)}
        </p>
      )}
      {number && (
        <div className="work-quiet">
          <button type="button" disabled={busy} aria-expanded={open === "off"} onClick={() => (setProblem(""), setOpen(open === "off" ? null : "off"))}>
            {tx("We're not registered any more")}
          </button>
        </div>
      )}
    </section>
  );
}
