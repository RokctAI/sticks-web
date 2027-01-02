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

// The four pages of each kind of paperwork: the list, one record, a new one
// and a change. ../customers, ../products, ../quotes and ../invoices each
// open them for their own kind.

import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";

import { dayMonth, ZONE } from "../home-format";
import { PayFirst } from "../pay-again";
import { getPanel } from "../person";
import { getUnpaid, type Unpaid } from "../unpaid";
import { cash } from "../work/amounts";
import { Facts, WorkDone, WorkFind, WorkHead, WorkLoading, WorkNone, WorkRows, type Row } from "../work/parts";
import { placeOf } from "../work/place";
import { ask, REFUSALS } from "../work/result";
import { firstNumber, listBooks, readBook, readBusiness } from "./books";
import { BookForm } from "./form";
import { hrefOf, KINDS, PAY_FIRST, quotesLeftWords, stateOf, stepsOf, type Book, type Brief, type Kind } from "./kinds";
import { Steps } from "./steps";

export interface At {
  params: Promise<{ at?: string[] }>;
  searchParams: Promise<{ search?: string; show?: string; more?: string; done?: string; customer?: string; enquiry?: string }>;
}

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(new Date());
const day = (date?: string) => (date ? `${dayMonth(date, currentLocale())}${date.slice(0, 4) === today().slice(0, 4) ? "" : ` ${date.slice(0, 4)}`}` : "");

const DONE: Record<string, string> = {
  added: "Added.",
  saved: "Saved.",
  removed: "Removed.",
  confirm: "Confirmed.",
  cancel: "Cancelled.",
  decline: "Marked as declined.",
  paid: "The payment is in your books.",
  payment_back: "The payment is off. It is owed again.",
  take_back: "Taken back. It stays in your books as cancelled.",
};

/** A draft from before the VAT number came or went. */
const VAT_CHANGE = {
  add: "This was written before you added your VAT number. Press Change and save it again to put VAT on it.",
  remove: "This still has VAT on it, but your business isn't registered for VAT for that day. Press Change and save it again to take the VAT off.",
};

/** Above R5,000 the law wants the address of both on a tax invoice. */
const ADDRESS_MISSING = {
  own: "A tax invoice above R5,000 has to show your address. Add it before you send this.",
  customer: "A tax invoice above R5,000 has to show your customer's address. Add it before you send this.",
  both: "A tax invoice above R5,000 has to show your address and your customer's. Add them before you send this.",
};

function rowOf(kind: Kind, r: Brief, currency: string): Row {
  const money = cash(r.amount, r.currency ?? currency);
  if (kind === "customers") {
    return { key: r.name, href: hrefOf(kind, r.name), title: r.title, note: r.note, amount: r.amount ? money : "", state: r.amount ? { label: "Owes you", tone: "wait" } : undefined };
  }
  if (kind === "products") return { key: r.name, href: hrefOf(kind, r.name), title: r.title, note: r.note, amount: money };
  const last = !r.until ? "" : kind === "quotes" ? tx("holds until {day}") : tx("due {day}");
  const open = ["open", "unpaid", "part_paid", "late"].includes(r.state ?? "");
  return {
    key: r.name,
    href: hrefOf(kind, r.name),
    title: r.title,
    note: [r.name, open && last ? last.replace("{day}", day(r.until)) : day(r.date)].filter(Boolean).join(" · "),
    amount: money,
    state: stateOf(r.state),
  };
}

async function List({ kind, search, show, more }: { kind: Kind; search: string; show: string; more: number }) {
  const got = await listBooks(kind, { search, show, limit: more });
  if (typeof got === "string") return <WorkNone words={REFUSALS[got]} />;
  if (!got.rows.length) {
    return (
      <WorkNone words={search || show ? "Nothing here fits that." : KINDS[kind].none}>
        {!search && !show && got.can_add && (
          <Link href={hrefOf(kind, "new")} className="hub-btn">
            {tx(KINDS[kind].add)}
          </Link>
        )}
      </WorkNone>
    );
  }
  return (
    <>
      <WorkRows rows={got.rows.map((r) => rowOf(kind, r, got.currency))} />
      {got.more && more < 100 && (
        <Link className="work-more" scroll={false} href={`${hrefOf(kind)}?${new URLSearchParams({ ...(show ? { show } : {}), ...(search ? { search } : {}), more: "100" })}`}>
          {tx("Show more")}
        </Link>
      )}
      {got.more && more >= 100 && <p className="hub-muted work-more-note">{tx("Search to find older ones.")}</p>}
    </>
  );
}

function sentLine(b: Book) {
  if (!b.sent) return null;
  return tx("{to}, {day}").replace("{to}", b.sent.to).replace("{day}", day(b.sent.at.slice(0, 10)));
}

function Paper({ kind, b }: { kind: "quotes" | "invoices"; b: Book }) {
  const due = kind === "invoices" && b.owed != null && b.owed !== b.amount;
  return (
    <>
      <section className="hub-card work-card">
        <div className="work-top">
          <p className="work-figure">{cash(due ? b.owed! : b.amount, b.currency)}</p>
          {due && <p className="hub-muted">{(b.owed ? tx("still owed of {total}") : tx("paid of {total}")).replace("{total}", cash(b.amount, b.currency))}</p>}
        </div>
        <Facts
          facts={[
            { label: "Customer", value: b.customer ? <Link href={hrefOf("customers", b.customer)}>{b.title}</Link> : b.title },
            { label: "Date", value: day(b.date) },
            ...(b.until ? [{ label: kind === "quotes" ? "Holds until" : "Due", value: day(b.until) }] : []),
            ...(b.sent ? [{ label: "Sent to", value: sentLine(b) }] : []),
          ]}
        />
      </section>
      <section className="hub-card work-card">
        <ul className="work-lines">
          {(b.lines ?? []).map((l, i) => (
            <li key={i}>
              <b>{l.title}</b>
              <strong>{cash(l.amount, b.currency)}</strong>
              <small>
                {l.qty} × {cash(l.price, b.currency)}
                {l.note && `\n${l.note}`}
              </small>
            </li>
          ))}
        </ul>
        <div className="work-sum">
          {!!b.vat && (
            <>
              <div>
                <span>{tx("Before VAT")}</span>
                <span>{cash(b.subtotal ?? 0, b.currency)}</span>
              </div>
              <div>
                <span>{tx("VAT")}</span>
                <span>{cash(b.vat, b.currency)}</span>
              </div>
            </>
          )}
          <div className="is-total">
            <span>{tx("Total")}</span>
            <span>{cash(b.amount, b.currency)}</span>
          </div>
        </div>
        {b.vat_change === "number" && (
          <p className="hub-muted">
            {tx("There is no VAT on this.")}{" "}
            <Link href="/handson/business" className="underline underline-offset-4">
              {tx("Registered for VAT? Add your number")}
            </Link>
          </p>
        )}
        {b.note && <p className="work-words hub-muted">{b.note}</p>}
      </section>
      {!!b.payments?.length && (
        <section className="hub-card work-card">
          <h2>{tx("Payments")}</h2>
          <Facts facts={b.payments.map((p) => ({ label: `${day(p.date)}, ${tx(p.how === "cash" ? "cash" : "bank")}`, value: cash(p.amount, b.currency) }))} />
        </section>
      )}
    </>
  );
}

function Person({ b }: { b: Book }) {
  return (
    <>
      <section className="hub-card work-card">
        <div className="work-top">
          <p className="work-figure">{cash(b.amount, b.currency)}</p>
          <p className="hub-muted">{tx(b.amount ? "owed to you" : "nothing is owed")}</p>
        </div>
        <Facts
          facts={[
            ...(b.before ? [{ label: "From before Sticks", value: cash(b.before.owed, b.currency) }] : []),
            { label: "Email", value: b.email ? <a href={`mailto:${b.email}`}>{b.email}</a> : tx("none yet") },
            { label: "Phone", value: b.phone ? <a href={`tel:${b.phone.replace(/\s/g, "")}`}>{b.phone}</a> : tx("none yet") },
            ...(b.address ? [{ label: "Address", value: <span className="whitespace-pre-line">{b.address}</span> }] : []),
            ...(b.vat_number ? [{ label: "VAT number", value: b.vat_number }] : []),
          ]}
        />
      </section>
      {!!b.documents?.length && (
        <WorkRows rows={b.documents.map((d) => ({ ...rowOf(d.kind, d, b.currency), title: tx(KINDS[d.kind].one) }))} />
      )}
    </>
  );
}

/** What stands in the way of the next step on this record, for a business whose plan isn't paid. */
function payFirstFor(kind: Kind, b: Book) {
  if (kind === "invoices") return PAY_FIRST.invoice;
  if (kind !== "quotes") return PAY_FIRST.record;
  return b.steps.length && b.state === "open" ? PAY_FIRST.toInvoice : b.steps.length ? null : PAY_FIRST.quote;
}

const quotesLeft = (unpaid: Unpaid | null) => (unpaid ? unpaid.quotes_left : Infinity);

async function Record({ kind, name, done }: { kind: Kind; name: string; done?: string }) {
  const [b, unpaid] = await Promise.all([readBook(kind, name), getUnpaid()]);
  const back = { href: hrefOf(kind), label: KINDS[kind].many };
  if (typeof b === "string") {
    return (
      <>
        <WorkHead title={tx(KINDS[kind].one)} back={back} />
        <WorkNone words={REFUSALS[b]} />
      </>
    );
  }
  const paper = kind === "quotes" || kind === "invoices";
  const payFirst = unpaid && payFirstFor(kind, b);
  const first = kind === "quotes" && b.steps.includes("invoice") ? await firstNumber("invoices") : null;
  const words = done === "send" && b.sent ? tx("Sent to {to}.").replace("{to}", b.sent.to) : done && DONE[done] && tx(DONE[done]);
  return (
    <>
      <WorkHead title={paper ? b.name : b.title} back={back} state={stateOf(b.state)} />
      {words && <WorkDone words={words} />}
      {done === "unsent" && <p role="alert" className="work-problem">{tx("It is confirmed, but the email didn't go. Try Send again, or download it and send it yourself.")}</p>}
      {(b.vat_change === "add" || b.vat_change === "remove") && <p role="alert" className="work-problem">{tx(VAT_CHANGE[b.vat_change])}</p>}
      {b.address_missing && ADDRESS_MISSING[b.address_missing] && (
        <p role="alert" className="work-problem">
          {tx(ADDRESS_MISSING[b.address_missing])}{" "}
          {b.address_missing !== "customer" && <Link href="/handson/business" className="underline underline-offset-4">{tx("Your address")}</Link>}
          {b.address_missing === "both" && " · "}
          {b.address_missing !== "own" && b.customer && <Link href={hrefOf("customers", b.customer, "edit")} className="underline underline-offset-4">{tx("Their address")}</Link>}
        </p>
      )}
      <div className="work-record">
        <div className="work-main">
          {paper ? (
            <Paper kind={kind} b={b} />
          ) : kind === "customers" ? (
            <Person b={b} />
          ) : (
            <section className="hub-card work-card">
              <p className="work-figure">{cash(b.amount, b.currency)}</p>
              {b.note && <p className="work-words">{b.note}</p>}
            </section>
          )}
        </div>
        <div className="work-side">
          <Steps kind={kind} book={{ name: b.name, steps: stepsOf(b), last: b.undo?.payment, state: b.state, email: b.email, owed: b.before?.owed ?? b.owed ?? 0, currency: b.currency, sent: !!b.sent, picture: b.picture }} today={today()} can={{ quote: quotesLeft(unpaid) > 0, invoice: !unpaid }} first={first} />
          {payFirst && <PayFirst unpaid={unpaid} words={payFirst} />}
        </div>
      </div>
    </>
  );
}

/** Somebody who asked and is no customer yet: a quote for them makes them none. */
async function whoAsked(name?: string | null) {
  const e = name ? await ask<{ name: string; title: string }>("api.crm.enquiries.get", { name }) : null;
  return e && typeof e !== "string" ? { name: e.name, title: e.title } : null;
}

async function Form({ kind, name, customer, enquiry }: { kind: Kind; name?: string; customer?: string; enquiry?: string }) {
  const unpaid = await getUnpaid();
  if (unpaid && !name && !(kind === "quotes" && quotesLeft(unpaid) > 0)) return <PayFirst unpaid={unpaid} words={PAY_FIRST[kind]} />;
  const paper = kind === "quotes" || kind === "invoices";
  const [book, people, goods, business, first, known] = await Promise.all([
    name ? readBook(kind, name) : null,
    paper ? listBooks("customers", { limit: 100 }) : null,
    paper ? listBooks("products", { limit: 100 }) : null,
    paper ? readBusiness() : null,
    paper && !name ? firstNumber(kind) : null,
    kind === "customers" && !name ? listBooks("customers", { limit: 1 }) : null,
  ]);
  if (typeof book === "string") return <WorkNone words={REFUSALS[book]} />;
  if (typeof people === "string") return <WorkNone words={REFUSALS[people]} />;
  const asked = kind === "quotes" ? await whoAsked(book ? book.enquiry : enquiry) : null;
  if (unpaid && book && !book.steps.includes("edit")) return <PayFirst unpaid={unpaid} words={PAY_FIRST.record} />;
  if (book && !book.steps.includes("edit")) return <WorkNone words="It is confirmed already, so it can't be changed. Cancel it and make a new one." />;
  const products = goods && typeof goods !== "string" ? goods.rows : [];
  return (
    <BookForm
      kind={kind}
      book={book}
      customer={customer}
      enquiry={asked}
      customers={(people?.rows ?? []).map((c) => ({ name: c.name, title: c.title }))}
      products={products.map((p) => ({ name: p.name, title: p.title, price: p.amount }))}
      vatRate={business && typeof business !== "string" ? business.vat_rate : 0}
      vatFrom={(business && typeof business !== "string" && business.vat_from) || ""}
      currency={book?.currency ?? people?.currency ?? "ZAR"}
      today={today()}
      first={first}
      asksAddress={book ? book.address !== undefined : !!known && typeof known !== "string" && known.addresses === true}
    />
  );
}

export async function BookPage({ kind, params, searchParams }: At & { kind: Kind }) {
  await getPanel(); // signed in, or on to the sign-in page
  const [{ at }, q] = await Promise.all([params, searchParams]);
  const place = placeOf(at);
  if (!place) notFound();
  const k = KINDS[kind];
  if (place.page === "list") {
    const search = String(q.search ?? "").slice(0, 100);
    const show = k.tabs?.some((t) => t.show === q.show) ? q.show! : "";
    const unpaid = await getUnpaid();
    return (
      <div className="work">
        <WorkHead title={tx(k.many)}>
          {(!unpaid || (kind === "quotes" && unpaid.quotes_left > 0)) && (
            <Link href={hrefOf(kind, "new")} className="hub-btn">
              {tx(k.add)}
            </Link>
          )}
        </WorkHead>
        {unpaid && !unpaid.by_hand && !unpaid.cleared && kind === "quotes" && <p className="work-note">{tx(quotesLeftWords(unpaid.quotes_left))}</p>}
        {q.done === "removed" && <WorkDone words={tx(DONE.removed)} />}
        <WorkFind key={search} path={hrefOf(kind)} search={search} show={show} tabs={k.tabs} />
        <Suspense key={`${search}|${show}|${q.more}`} fallback={<WorkLoading list />}>
          <List kind={kind} search={search} show={show} more={q.more ? 100 : 30} />
        </Suspense>
      </div>
    );
  }
  if (place.page === "record") {
    return (
      <div className="work">
        <Suspense key={`${place.name}|${q.done}`} fallback={<WorkLoading />}>
          <Record kind={kind} name={place.name!} done={q.done} />
        </Suspense>
      </div>
    );
  }
  return (
    <div className="work">
      <WorkHead
        title={place.name ? tx("Change {name}").replace("{name}", place.name) : tx(k.add)}
        back={place.name ? { href: hrefOf(kind, place.name), label: k.one } : { href: hrefOf(kind), label: k.many }}
      />
      <Suspense fallback={<WorkLoading />}>
        <Form kind={kind} name={place.name} customer={q.customer} enquiry={q.enquiry} />
      </Suspense>
    </div>
  );
}
