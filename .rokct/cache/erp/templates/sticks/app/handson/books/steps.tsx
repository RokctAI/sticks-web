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

import { useEffect, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";

import { tx } from "@/app/lib/i18n/phrases";
import { canShareFiles, downloadFiles, shareFiles } from "@/app/lib/share-files";

import { cash, typed } from "../work/amounts";
import { pdfOf, picturesOf, take } from "./actions";
import { chosenNumber, FirstNumber } from "./first-number";
import { hrefOf, type Kind, type Payment, type Step } from "./kinds";

interface OnPage {
  name: string;
  steps: Step[];
  /** The payment that "payment_back" takes off. */
  last?: Payment | null;
  state?: string;
  email?: string;
  owed: number;
  currency: string;
  sent: boolean;
  picture?: boolean;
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
  payment_back: "Take off the payment",
  take_back: "Take it back",
};

/** What a step that needs a second look says, and its button. */
const LOOK: Partial<Record<Step, { words: string; go: string }>> = {
  confirm: { words: "It gets its place in your books and can't be changed afterwards. Nothing is sent: you can share it yourself then.", go: "Confirm" },
  remove: { words: "It leaves your lists. This can't be taken back.", go: "Remove" },
  cancel: { words: "It stays in your books as cancelled. This can't be taken back.", go: "Cancel it" },
  payment_back: { words: "The payment of {amount} comes off and the invoice is owed again. Do this when it was marked as paid by mistake.", go: "Take it off" },
  take_back: { words: "The invoice and what was paid on it stay in your books as cancelled. No money moves: pay your customer back yourself if they paid.", go: "Take it back" },
};
const BIG: Step[] = ["send", "invoice", "paid"];

const fileOf = (name: string, type: string, base64 = "") => new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], name, { type });
const PDF = "application/pdf";
const PNG = "image/png";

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
    if (open === "payment_back") return go(open, { payment: book.last?.name });
    if (open !== "paid") return go(open);
    const amount = typed(String(form.get("amount") ?? ""));
    if (!(amount > 0)) return setProblem(tx("The amount is not a number we can use."));
    go("paid", { amount, date: form.get("date"), how: form.get("how") });
  };
  // Two ways to send it oneself, with the phone's own share menu (Ray 2027-01-01): the PDF, or a picture that is read in the
  // chat. A browser without that menu downloads it. A draft can still change, so it is confirmed before it is shared.
  const [menu, setMenu] = useState(false);
  const [waiting, setWaiting] = useState<File[] | null>(null);
  useEffect(() => setMenu(canShareFiles([fileOf("a.pdf", PDF), fileOf("a.png", PNG)])), []);
  const shares = menu && book.state !== "draft" && book.state !== "cancelled";
  const hand = async (files: File[]) => {
    if (!shares) return downloadFiles(files);
    // The files took longer than the browser lets a press count: the next press shares them.
    setWaiting((await shareFiles(files, { title: book.name })) === "press again" ? files : null);
  };
  const give = (picture: boolean) => {
    setProblem("");
    start(async () => {
      try {
        const out = picture ? await picturesOf(kind, book.name) : await pdfOf(kind, book.name);
        if ("problem" in out) return setProblem(out.problem);
        await hand("pdf" in out ? [fileOf(out.file, PDF, out.pdf)] : out.pictures.map((p, i, all) => fileOf(`${book.name}${all.length > 1 ? `-${i + 1}` : ""}.png`, PNG, p)));
      } catch {
        setProblem("Couldn't share. Try again.");
      }
    });
  };
  const again = () => waiting && start(() => hand(waiting).catch(() => setProblem("Couldn't share. Try again.")));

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
          {LOOK[open] && <p>{tx(LOOK[open]!.words).replace("{amount}", cash(book.last?.amount ?? 0, book.currency))}</p>}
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
      {waiting && !busy && (
        <button type="button" onClick={again} className="hub-btn">
          {tx("It's ready: share it")}
        </button>
      )}
      {(paper || quiet.length > 0) && (
        <div className="work-quiet">
          {paper && (
            <button type="button" disabled={busy} onClick={() => give(false)}>
              {tx(shares ? "Share the PDF" : "Download the PDF")}
            </button>
          )}
          {paper && book.picture && (
            <button type="button" disabled={busy} onClick={() => give(true)}>
              {tx(shares ? "Share a picture" : "Download a picture")}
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
