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

// The form behind New and Change: a customer, a product, or a quote or
// invoice with its lines. It adds up as somebody types; the server works the
// amounts out again and its answer is what counts.

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import Link from "next/link";

import { tx } from "@/app/lib/i18n/phrases";

import { cash, daysOn, howMany, lineTotal, typed } from "../work/amounts";
import { save } from "./actions";
import { chosenNumber, FirstNumber } from "./first-number";
import { hrefOf, type Book, type Kind } from "./kinds";
import { Pick, type Choice } from "./pick";

interface Draft {
  key: number;
  product: string | null;
  title: string;
  note: string;
  qty: string;
  price: string;
}

const empty = (key: number): Draft => ({ key, product: null, title: "", note: "", qty: "1", price: "" });
const asTyped = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

function Field({ label, hint, children, id }: { label: string; hint?: string; children: ReactNode; id?: string }) {
  return (
    <div className="work-field">
      <label htmlFor={id}>{tx(label)}</label>
      {children}
      {hint && <small>{tx(hint)}</small>}
    </div>
  );
}

export function BookForm({ kind, book, customer, enquiry = null, customers, products, currency, vatRate, vatFrom = "", today, first = null, asksAddress = false }: {
  kind: Kind;
  book: Book | null;
  /** The customer whose page this was opened from. */
  customer?: string;
  /** The quote is for somebody who only asked; they stay an enquiry. */
  enquiry?: { name: string; title: string } | null;
  customers: Choice[];
  products: Choice[];
  currency: string;
  /** What VAT adds, as a percentage; 0 for a business without a VAT number. */
  vatRate: number;
  /** The day from which it does; "" for every day. */
  vatFrom?: string;
  today: string;
  /** The number to offer when this is the first one and this person is asked. */
  first?: string | null;
  /** The server keeps a customer's address. */
  asksAddress?: boolean;
}) {
  const from = book?.customer ?? customers.find((c) => c.name === customer)?.name ?? null;
  const [who, setWho] = useState({ name: from, title: book?.title ?? customers.find((c) => c.name === from)?.title ?? "" });
  const [lines, setLines] = useState<Draft[]>(() =>
    book?.lines?.length ? book.lines.map((l, i) => ({ key: i, product: l.product, title: l.title, note: l.note, qty: String(l.qty), price: asTyped(l.price) })) : [empty(0)],
  );
  const [date, setDate] = useState(book?.date ?? today);
  const [until, setUntil] = useState(book?.until ?? daysOn(today, 30));
  const [problem, setProblem] = useState("");
  const [saving, start] = useTransition();
  const paper = kind === "quotes" || kind === "invoices";
  const change = (key: number, to: Partial<Draft>) => setLines((all) => all.map((l) => (l.key === key ? { ...l, ...to } : l)));

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (field: string) => String(form.get(field) ?? "").trim();
    let values: Record<string, unknown>;
    if (paper) {
      const used = lines.filter((l) => l.title.trim() || l.price.trim());
      if (!enquiry && !who.name && !who.title.trim()) return setProblem(tx("Choose a customer first."));
      if (!used.length) return setProblem(tx("Add at least one line."));
      if (used.some((l) => !l.title.trim())) return setProblem(tx("Say what each line is for."));
      if (used.some((l) => !(howMany(l.qty) > 0) || !(typed(l.price || "0") >= 0))) return setProblem(tx("Check the numbers on each line."));
      values = {
        ...(enquiry ? { enquiry: enquiry.name } : who.name ? { customer: who.name } : { new_customer: who.title.trim() }),
        date,
        [kind === "quotes" ? "until" : "due"]: until,
        lines: used.map((l) => ({ product: l.product, title: l.title.trim(), note: l.note, qty: howMany(l.qty), price: typed(l.price || "0") })),
        note: text("note"),
      };
    } else if (kind === "customers") {
      values = { title: text("title"), company: form.get("company") === "1", email: text("email"), phone: text("phone"), vat_number: text("vat_number"), ...(asksAddress ? { address: text("address") } : {}) };
    } else {
      const price = typed(text("price") || "0");
      if (Number.isNaN(price)) return setProblem(tx("The price is not a number we can use."));
      values = { title: text("title"), price, note: text("note") };
    }
    setProblem("");
    start(async () => {
      const out = await save(kind, book?.name ?? null, values, chosenNumber(form));
      if (out?.problem) setProblem(out.problem);
    });
  };

  const total = lines.reduce((sum, l) => sum + lineTotal(l.qty, l.price), 0);
  const rate = date < vatFrom ? 0 : vatRate;
  const vat = Math.round(total * rate) / 100;
  return (
    <form onSubmit={submit} onChange={() => setProblem("")} className="work-form" noValidate={paper}>
      {kind === "customers" && (
        <div className="hub-card work-card work-fields">
          <fieldset className="work-field">
            <legend className="sr-only">{tx("Kind of customer")}</legend>
            <div className="work-choice">
              <label>
                <input type="radio" name="company" value="1" defaultChecked={book ? book.company : true} />
                <span>{tx("Business")}</span>
              </label>
              <label>
                <input type="radio" name="company" value="0" defaultChecked={book ? !book.company : false} />
                <span>{tx("Person")}</span>
              </label>
            </div>
          </fieldset>
          <Field label="Name" id="title">
            <input id="title" name="title" required maxLength={140} defaultValue={book?.title} className="hub-input" autoComplete="off" />
          </Field>
          <Field label="Email" id="email" hint="Quotes and invoices go here.">
            <input id="email" name="email" type="email" maxLength={254} defaultValue={book?.email} className="hub-input" autoComplete="off" />
          </Field>
          <Field label="Phone" id="phone">
            <input id="phone" name="phone" type="tel" maxLength={40} defaultValue={book?.phone} className="hub-input" autoComplete="off" />
          </Field>
          {asksAddress && (
            <Field label="Address" id="address" hint="Street, town and postal code, a line each. It goes on their quotes and invoices.">
              <textarea id="address" name="address" rows={4} maxLength={500} defaultValue={book?.address} className="hub-input" autoComplete="off" />
            </Field>
          )}
          <Field label="VAT number" id="vat_number" hint="If they are registered for VAT. It goes on their invoices.">
            <input id="vat_number" name="vat_number" maxLength={40} defaultValue={book?.vat_number} className="hub-input" autoComplete="off" />
          </Field>
        </div>
      )}
      {kind === "products" && (
        <div className="hub-card work-card work-fields">
          <Field label="Name" id="title">
            <input id="title" name="title" required maxLength={140} defaultValue={book?.title} className="hub-input" autoComplete="off" />
          </Field>
          <Field label="Price" id="price" hint="What one costs your customer. You can still change it on a quote or invoice.">
            <input id="price" name="price" inputMode="decimal" defaultValue={book ? asTyped(book.price ?? 0) : ""} placeholder="0.00" className="hub-input" />
          </Field>
          <Field label="Description" id="note" hint="Shown under the name on a quote or invoice.">
            <textarea id="note" name="note" maxLength={2000} defaultValue={book?.note} className="hub-input" />
          </Field>
        </div>
      )}
      {paper && (
        <>
          {first && (
            <div className="hub-card work-card work-fields">
              <FirstNumber kind={kind as "quotes" | "invoices"} suggest={first} />
            </div>
          )}
          <div className="hub-card work-card work-fields">
            {enquiry ? (
              <Field label="For" hint="They become a customer when this quote becomes an invoice.">
                <p className="work-note">{enquiry.title}</p>
              </Field>
            ) : <Field label="Customer">
              <Pick
                kind="customers"
                choices={customers}
                value={who.title}
                label={tx("Customer")}
                currency={currency}
                placeholder={tx("Name of the customer")}
                onType={(title) => setWho({ name: null, title })}
                onPick={(c) => setWho({ name: c.name, title: c.title })}
                addNew={(title) => setWho({ name: null, title })}
              />
            </Field>}
            <div className="work-pair">
              <Field label="Date" id="date">
                <input id="date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="hub-input" />
              </Field>
              <Field label={kind === "quotes" ? "Holds until" : "Due"} id="until">
                <input id="until" type="date" required min={date} value={until} onChange={(e) => setUntil(e.target.value)} className="hub-input" />
              </Field>
            </div>
          </div>
          <div className="hub-card work-card">
            {lines.map((l, i) => (
              <div key={l.key} className="work-line">
                <Field label={i ? "And" : "What for"}>
                  <Pick
                    kind="products"
                    choices={products}
                    value={l.title}
                    label={tx("What for")}
                    currency={currency}
                    placeholder={tx("A product, or your own words")}
                    onType={(title) => change(l.key, { title, product: null })}
                    onPick={(c) => change(l.key, { title: c.title, product: c.name, price: c.price == null ? l.price : asTyped(c.price) })}
                  />
                </Field>
                <div className="work-line-row">
                  <Field label="How many" id={`qty-${l.key}`}>
                    <input id={`qty-${l.key}`} inputMode="decimal" value={l.qty} onChange={(e) => change(l.key, { qty: e.target.value })} className="hub-input" />
                  </Field>
                  <Field label="Price" id={`price-${l.key}`}>
                    <input id={`price-${l.key}`} inputMode="decimal" placeholder="0.00" value={l.price} onChange={(e) => change(l.key, { price: e.target.value })} className="hub-input" />
                  </Field>
                  <output htmlFor={`qty-${l.key} price-${l.key}`}>{cash(lineTotal(l.qty, l.price), currency)}</output>
                </div>
                {lines.length > 1 && (
                  <div className="work-line-end">
                    <button type="button" onClick={() => setLines((all) => all.filter((x) => x.key !== l.key))}>
                      {tx("Take out")}
                    </button>
                  </div>
                )}
              </div>
            ))}
            <button type="button" className="work-add" onClick={() => setLines((all) => [...all, empty(Math.max(...all.map((l) => l.key)) + 1)])}>
              {tx("Add a line")}
            </button>
            <div className="work-sum">
              {rate > 0 && (
                <>
                  <div>
                    <span>{tx("Before VAT")}</span>
                    <span>{cash(total, currency)}</span>
                  </div>
                  <div>
                    <span>{tx("VAT")}</span>
                    <span>{cash(vat, currency)}</span>
                  </div>
                </>
              )}
              <div className="is-total">
                <span>{tx("Total")}</span>
                <span>{cash(total + vat, currency)}</span>
              </div>
            </div>
          </div>
          <div className="hub-card work-card work-fields">
            <Field label="Note to the customer" id="note" hint="Printed at the bottom. You can leave it empty.">
              <textarea id="note" name="note" maxLength={4000} defaultValue={book?.note} className="hub-input" />
            </Field>
          </div>
        </>
      )}
      {problem && !saving && (
        <p role="alert" className="work-problem">
          {tx(problem)}
        </p>
      )}
      <div className="work-save">
        <button type="submit" disabled={saving} className={`hub-btn${saving ? " is-busy" : ""}`}>
          {tx(paper && !book ? "Save as a draft" : "Save")}
        </button>
        <p className="work-quiet">
          <Link href={hrefOf(kind, book?.name)}>{tx("Leave it")}</Link>
        </p>
      </div>
    </form>
  );
}
