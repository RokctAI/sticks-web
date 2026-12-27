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

// What can be done with a record now. The likeliest step is the large button,
// the others are under it. A step that reaches a customer, moves money or
// can't be taken back shows what it will do first.

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";

import { tx } from "@/app/lib/i18n/phrases";

import { cash, typed } from "../work/amounts";
import { pdfOf, take } from "./actions";
import { chosenNumber, FirstNumber } from "./first-number";
import { hrefOf, type Kind, type Step } from "./kinds";

interface OnPage {
  name: string;
  steps: Step[];
  state?: string;
  email?: string;
  owed: number;
  currency: string;
  sent: boolean;
}

const NAMES: Record<Step, string> = {
  send: "Send",
  confirm: "Confirm without sending",
  edit: "Change",
  remove: "Remove",
  invoice: "Make the invoice",
  decline: "They said no",
  cancel: "Cancel it",
  paid: "Mark as paid",
};

/** What a step that needs a second look says, and its button. */
const LOOK: Partial<Record<Step, { words: string; go: string }>> = {
  confirm: { words: "It gets its place in your books and can't be changed afterwards. Nothing is sent.", go: "Confirm" },
  remove: { words: "It leaves your lists. This can't be taken back.", go: "Remove" },
  cancel: { words: "It stays in your books as cancelled. This can't be taken back.", go: "Cancel it" },
};
const BIG: Step[] = ["send", "invoice", "paid"];

function download(file: string, base64: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: file });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** can: what may be made or downloaded; a business whose plan isn't paid makes few quotes and no invoices. */
export function Steps({ kind, book, today, can, first = null }: { kind: Kind; book: OnPage; today: string; can: { quote: boolean; invoice: boolean }; first?: string | null }) {
  const [open, setOpen] = useState<Step | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const paper = kind === "quotes" || (kind === "invoices" && can.invoice);

  const go = (step: Step, values: Record<string, unknown> = {}, number: string | null = null) => {
    setProblem("");
    start(async () => {
      const out = await take(kind, book.name, step, values, number);
      if (out?.problem) setProblem(out.problem);
    });
  };
  const press = (step: Step) => ((step === "invoice" && !first) || step === "decline" ? go(step) : (setProblem(""), setOpen(open === step ? null : step)));
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!open) return;
    const form = new FormData(e.currentTarget);
    if (open === "send") return go("send", { email: String(form.get("email") ?? "").trim() });
    if (open === "invoice") return go("invoice", {}, chosenNumber(form));
    if (open !== "paid") return go(open);
    const amount = typed(String(form.get("amount") ?? ""));
    if (!(amount > 0)) return setProblem(tx("The amount is not a number we can use."));
    go("paid", { amount, date: form.get("date"), how: form.get("how") });
  };
  const print = () => {
    setProblem("");
    start(async () => {
      const out = await pdfOf(kind, book.name);
      if ("problem" in out) setProblem(out.problem);
      else download(out.file, out.pdf);
    });
  };

  const big = book.steps.filter((s) => BIG.includes(s));
  const quiet = book.steps.filter((s) => !BIG.includes(s) && s !== "edit");
  if (!paper && !book.steps.length && !(kind === "customers" && can.quote)) return null;
  const label = (s: Step) => tx(s === "send" && book.sent ? "Send again" : s === "paid" && kind === "customers" ? "Paid from before" : NAMES[s]);
  return (
    <section className="hub-card work-card" aria-label={tx("What you can do")}>
      <div className="work-steps">
        {kind === "customers" && can.invoice && (
          <Link href={`${hrefOf("invoices", "new")}?customer=${encodeURIComponent(book.name)}`} className="hub-btn">
            {tx("New invoice")}
          </Link>
        )}
        {kind === "customers" && can.quote && (
          <Link href={`${hrefOf("quotes", "new")}?customer=${encodeURIComponent(book.name)}`} className={`hub-btn${can.invoice ? " hub-btn-quiet" : ""}`}>
            {tx("New quote")}
          </Link>
        )}
        {big.map((s, i) => (
          <button key={s} type="button" disabled={busy} aria-expanded={s === "invoice" && !first ? undefined : open === s} onClick={() => press(s)} className={`hub-btn${i || kind === "customers" ? " hub-btn-quiet" : ""}${busy && s === "invoice" && !open ? " is-busy" : ""}`}>
            {label(s)}
          </button>
        ))}
        {book.steps.includes("edit") && (
          <Link href={hrefOf(kind, book.name, "edit")} className={`hub-btn${big.length || kind === "customers" ? " hub-btn-quiet" : ""}`}>
            {tx(NAMES.edit)}
          </Link>
        )}
      </div>
      {open && (
        <form onSubmit={submit} onChange={() => setProblem("")} className="work-ask" key={open}>
          {open === "send" && (
            <>
              <div className="work-field">
                <label htmlFor="send-to">{tx("Email it to")}</label>
                <input id="send-to" name="email" type="email" required maxLength={254} defaultValue={book.email} className="hub-input" />
                <small>{tx(book.state === "draft" ? "They get it as a PDF from your business. After that it can't be changed." : "They get it as a PDF from your business.")}</small>
              </div>
            </>
          )}
          {open === "invoice" && first && <FirstNumber kind="invoices" suggest={first} />}
          {open === "paid" && (
            <>
              <div className="work-pair">
                <div className="work-field">
                  <label htmlFor="paid-amount">{tx("Amount")}</label>
                  <input id="paid-amount" name="amount" inputMode="decimal" required defaultValue={book.owed.toFixed(2)} className="hub-input" />
                </div>
                <div className="work-field">
                  <label htmlFor="paid-date">{tx("Paid on")}</label>
                  <input id="paid-date" name="date" type="date" required max={today} defaultValue={today} className="hub-input" />
                </div>
              </div>
              <div className="work-choice">
                <label>
                  <input type="radio" name="how" value="bank" defaultChecked />
                  <span>{tx("Into the bank")}</span>
                </label>
                <label>
                  <input type="radio" name="how" value="cash" />
                  <span>{tx("Cash")}</span>
                </label>
              </div>
              <small className="hub-muted">{tx("{amount} is still owed. Type less if they paid a part.").replace("{amount}", cash(book.owed, book.currency))}</small>
            </>
          )}
          {LOOK[open] && <p>{tx(LOOK[open]!.words)}</p>}
          <button type="submit" disabled={busy} className={`hub-btn${busy ? " is-busy" : ""}`}>
            {tx(open === "send" ? "Send it now" : open === "paid" ? "Save the payment" : open === "invoice" ? NAMES.invoice : LOOK[open]!.go)}
          </button>
        </form>
      )}
      {problem && !busy && (
        <p role="alert" className="work-problem">
          {tx(problem)}
        </p>
      )}
      {(paper || quiet.length > 0) && (
        <div className="work-quiet">
          {paper && (
            <button type="button" disabled={busy} onClick={print}>
              {tx("Download")}
            </button>
          )}
          {quiet.map((s) => (
            <button key={s} type="button" disabled={busy} onClick={() => press(s)}>
              {tx(NAMES[s])}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
