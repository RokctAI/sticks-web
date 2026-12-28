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

// Where customers pay: typed by the owner, then a code from their email
// (agent queue item 1168). Nobody else has a box for it.

import { useState, useTransition, type FormEvent } from "react";

import { tx } from "@/app/lib/i18n/phrases";

import type { BankDetails, OwnBank } from "../books/kinds";
import { Facts } from "../work/parts";
import { saveBankAccount, sendBankCode } from "./actions";

export function BankAccount({ bank }: { bank: OwnBank }) {
  const [open, setOpen] = useState(!bank.filled_in);
  const [typed, setTyped] = useState<BankDetails>({ name: bank.name, bank: bank.bank, number: bank.number ?? "", branch: bank.branch ?? "" });
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [again, setAgain] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();

  const send = (asked: BankDetails, more = false) => {
    setProblem("");
    setAgain(false);
    start(async () => {
      const out = await sendBankCode(asked);
      if (out.problem) return setProblem(out.problem);
      setSentTo(out.to ?? "");
      setAgain(more);
    });
  };
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    if (sentTo === null) {
      const now = Object.fromEntries((["name", "bank", "number", "branch"] as const).map((k) => [k, String(form.get(k) ?? "").trim()])) as BankDetails;
      setTyped(now);
      if (!now.name || !now.bank || !now.number) return setProblem("Fill in the name on the account, the bank and the account number.");
      return send(now);
    }
    const code = String(form.get("code") ?? "").replace(/\s/g, "");
    if (code.length !== 6) return setProblem("Type the six digits from the email.");
    setProblem("");
    setAgain(false);
    start(async () => {
      const out = await saveBankAccount(typed, code);
      if (out?.problem) setProblem(out.problem);
    });
  };

  const digits = bank.country === "South Africa" ? "numeric" : undefined;
  const box = (key: keyof BankDetails, label: string, more: { hint?: string; max: number; numeric?: boolean }) => (
    <div className="work-field">
      <label htmlFor={`bank-${key}`}>{label}</label>
      <input id={`bank-${key}`} name={key} defaultValue={typed[key]} maxLength={more.max} inputMode={more.numeric ? digits : undefined} autoComplete="off" className="hub-input" />
      {more.hint && <small>{more.hint}</small>}
    </div>
  );
  return (
    <section className="hub-card work-card">
      {!open && (
        <div className="work-steps">
          <button type="button" className="hub-btn hub-btn-quiet" onClick={() => setOpen(true)}>
            {tx("Change the bank account")}
          </button>
        </div>
      )}
      {open && (
        <form onSubmit={submit} onChange={() => setProblem("")} className="work-fields" key={sentTo === null ? "details" : "code"} noValidate>
          {sentTo === null ? (
            <>
              {box("name", tx("Name on the account"), { max: 140 })}
              {box("bank", tx("Bank"), { max: 80 })}
              {box("number", tx("Account number"), { max: 42, numeric: true })}
              {box("branch", tx("Branch code"), { max: 14, numeric: true, hint: tx("Leave it empty if you don't know it.") })}
              <p className="hub-muted">{tx("We email you a code before anything changes, and every owner of the business hears about it.")}</p>
            </>
          ) : (
            <>
              <h2>{tx("Is this number right?")}</h2>
              <Facts
                facts={[
                  { label: "Account number", value: typed.number },
                  { label: "Bank", value: typed.bank },
                  ...(typed.branch ? [{ label: "Branch code", value: typed.branch }] : []),
                  { label: "Name on the account", value: typed.name },
                ]}
              />
              <p className="hub-muted">{tx("Customers pay into it. We sent a code to {email}.").replace("{email}", sentTo)}</p>
              <div className="work-field">
                <label htmlFor="bank-code">{tx("The code from your email")}</label>
                <input id="bank-code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={9} className="hub-input" />
              </div>
              {again && <p role="status">{tx("We sent another code. Look in your spam folder too.")}</p>}
            </>
          )}
          <button type="submit" disabled={busy} className={`hub-btn${busy ? " is-busy" : ""}`}>
            {tx(sentTo === null ? "Send me a code" : "Put it on my invoices")}
          </button>
        </form>
      )}
      {problem && !busy && (
        <p role="alert" className="work-problem">
          {tx(problem)}
        </p>
      )}
      {sentTo !== null && (
        <div className="work-quiet">
          <button type="button" disabled={busy} onClick={() => send(typed, true)}>
            {tx("Send another code")}
          </button>
          <button type="button" disabled={busy} onClick={() => (setProblem(""), setAgain(false), setSentTo(null))}>
            {tx("Change the details")}
          </button>
        </div>
      )}
    </section>
  );
}
