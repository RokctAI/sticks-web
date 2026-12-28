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

// /handson/bills: what the business has to pay, with a photo of the slip; /new, and one of them (agent queue items 346 and 861).

import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { tx } from "@/app/lib/i18n/phrases";

import { PayFirst } from "../../pay-again";
import { getPanel } from "../../person";
import { getUnpaid } from "../../unpaid";
import { Facts, WorkDone, WorkFind, WorkHead, WorkLoading, WorkNone, WorkRows, type State } from "../../work/parts";
import { cash, daysOn } from "../../work/amounts";
import { WorkForm, WorkSteps, type Box, type Step } from "../../work/ask";
import { placeOf } from "../../work/place";
import { ask, REFUSALS } from "../../work/result";
import { dayName, dayOf, todayIs } from "../../work/when";
import { add, take } from "../actions";

interface At {
  params: Promise<{ at?: string[] }>;
  searchParams: Promise<{ show?: string; done?: string; more?: string }>;
}

interface Bill {
  name: string;
  title: string;
  note?: string;
  amount: number;
  total: number;
  currency: string;
  date: string;
  until?: string;
  state: string;
  number?: string;
  photo?: boolean;
  payments?: { date: string; amount: number; how: "bank" | "cash" }[];
  steps?: string[];
}
interface Listed {
  rows: Bill[];
  more: boolean;
  currency: string;
  can_add: boolean;
  owed: number;
  suppliers: string[];
}

const HOME = "/handson/bills";
const TABS = [
  { show: "", label: "To pay" },
  { show: "late", label: "Late" },
  { show: "paid", label: "Paid" },
];
const STATES: Record<string, State> = {
  draft: { label: "Draft", tone: "" },
  unpaid: { label: "Unpaid", tone: "wait" },
  part_paid: { label: "Part paid", tone: "wait" },
  late: { label: "Late", tone: "alert" },
  paid: { label: "Paid", tone: "go" },
};
const DONE: Record<string, string> = { added: "The bill is in your books.", paid: "The payment is in your books.", confirm: "Confirmed.", gone: "It is off your list." };
const HOW = [
  { value: "bank", label: "From the bank" },
  { value: "cash", label: "Cash" },
];

const list = (show: string, limit: number) => ask<Listed>("api.erp.bills.list", { show: show || "open", limit });
const dueOf = (b: Bill) => (b.until ? tx(b.state === "late" ? "was due {day}" : "due {day}").replace("{day}", dayName(b.until)) : "");

async function List({ show, many }: { show: string; many: number }) {
  const got = await list(show, many);
  if (typeof got === "string") return <WorkNone words={REFUSALS[got]} />;
  if (!got.rows.length) return <WorkNone words={show ? "Nothing here fits that." : "You have no bills to pay."} />;
  return (
    <>
      {!show && got.owed > 0 && <p className="work-note">{tx("{amount} to pay").replace("{amount}", cash(got.owed, got.currency))}</p>}
      <WorkRows
        rows={got.rows.map((b) => ({
          key: b.name,
          href: `${HOME}/${encodeURIComponent(b.name)}`,
          title: b.title,
          note: [b.note, b.state === "paid" ? dayOf(b.date) : dueOf(b)].filter(Boolean).join(" · "),
          amount: cash(b.state === "paid" ? b.total ?? b.amount : b.amount, b.currency),
          state: STATES[b.state],
        }))}
      />
      {got.more && many < 100 && (
        <Link className="work-more" scroll={false} href={`${HOME}?${new URLSearchParams({ ...(show ? { show } : {}), more: "100" })}`}>
          {tx("Show more")}
        </Link>
      )}
    </>
  );
}

async function New() {
  const [got, unpaid] = await Promise.all([list("", 1), getUnpaid()]);
  if (unpaid) return <PayFirst unpaid={unpaid} words="Pay again to write down a bill." />;
  if (typeof got === "string") return <WorkNone words={REFUSALS[got]} />;
  if (!got.can_add) return <WorkNone words={REFUSALS.closed} />;
  const today = todayIs();
  const boxes: Box[] = [
    { key: "photo", label: "Photograph a slip", kind: "photo", hint: "The photo stays with the bill, for whoever does your books." },
    { key: "who", label: "Who to pay", needed: true, names: got.suppliers, hint: "The name on the slip." },
    { key: "amount", label: "Amount", kind: "number", needed: true, half: true },
    { key: "due", label: "Due", kind: "day", needed: true, half: true, value: daysOn(today, 30) },
    { key: "what", label: "What for" },
    { key: "how", label: "If you paid it already", kind: "choice", choices: HOW },
  ];
  return <WorkForm boxes={boxes} go="Save the bill" other={{ label: "Save it as paid", key: "paid" }} leave={HOME} action={add.bind(null, today)} />;
}

async function Slip({ name }: { name: string }) {
  const got = await ask<{ kind: string; data: string }>("api.erp.bills.photo", { name });
  // eslint-disable-next-line @next/next/no-img-element
  return typeof got === "string" ? null : <img src={`data:${got.kind};base64,${got.data}`} alt={tx("The slip")} className="work-slip" />;
}

async function One({ name, done }: { name: string; done?: string }) {
  const b = await ask<Bill>("api.erp.bills.get", { name });
  const back = { href: HOME, label: "Bills to pay" };
  if (typeof b === "string") {
    return (
      <>
        <WorkHead title={tx("Bill")} back={back} />
        <WorkNone words={REFUSALS[b]} />
      </>
    );
  }
  const may = b.steps ?? [], today = todayIs(), paid = b.state === "paid";
  const steps: Step[] = [
    ...(may.includes("paid")
      ? [{
          key: "paid", label: "Mark as paid", big: true, go: "Save the payment", words: "This only writes it in your books. No money moves.",
          boxes: [
            { key: "amount", label: "Amount", kind: "number" as const, half: true, needed: true, value: b.amount.toFixed(2) },
            { key: "date", label: "Paid on", kind: "day" as const, half: true, needed: true, value: today, max: today },
            { key: "how", label: "", kind: "choice" as const, choices: HOW },
          ],
        }]
      : []),
    ...(may.includes("confirm") ? [{ key: "confirm", label: "Confirm", big: true, words: "It gets its place in your books.", go: "Confirm" }] : []),
    ...(may.includes("cancel") ? [{ key: "cancel", label: "Take it off", words: "It stays in your books as cancelled. This can't be taken back.", go: "Take it off" }] : []),
    ...(may.includes("remove") ? [{ key: "remove", label: "Remove", words: "It leaves your lists. This can't be taken back.", go: "Remove" }] : []),
  ];
  return (
    <>
      <WorkHead title={b.title} back={back} state={STATES[b.state]} />
      {done && DONE[done] && <WorkDone words={tx(DONE[done])} />}
      <div className="work-record">
        <div className="work-main">
          <section className="hub-card work-card">
            <div className="work-top">
              <p className="work-figure">{cash(paid ? b.total : b.amount, b.currency)}</p>
              {!paid && <p className="hub-muted">{dueOf(b)}</p>}
            </div>
            <Facts
              facts={[
                ...(b.note ? [{ label: "What for", value: b.note }] : []),
                { label: "Written down", value: dayOf(b.date) },
                ...(b.number ? [{ label: "Their number for it", value: b.number }] : []),
                ...(b.total !== b.amount && !paid ? [{ label: "Total", value: cash(b.total, b.currency) }] : []),
              ]}
            />
          </section>
          {!!b.payments?.length && (
            <section className="hub-card work-card">
              <h2>{tx("Payments")}</h2>
              <Facts facts={b.payments.map((p) => ({ label: `${dayOf(p.date)}, ${tx(p.how === "cash" ? "cash" : "bank")}`, value: cash(p.amount, b.currency) }))} />
            </section>
          )}
          {b.photo && (
            <Suspense fallback={<WorkLoading />}>
              <Slip name={name} />
            </Suspense>
          )}
        </div>
        <div className="work-side">
          <WorkSteps steps={steps} action={take.bind(null, name)} />
        </div>
      </div>
    </>
  );
}

export default async function Page({ params, searchParams }: At) {
  await getPanel(); // signed in, or on to the sign-in page
  const [{ at }, q] = await Promise.all([params, searchParams]);
  const place = placeOf(at);
  if (!place || place.page === "edit") notFound();
  const show = TABS.some((t) => t.show === q.show) ? q.show! : "";
  return (
    <div className="work">
      {place.page === "record" ? (
        <Suspense key={`${place.name}|${q.done}`} fallback={<WorkLoading />}>
          <One name={place.name!} done={q.done} />
        </Suspense>
      ) : place.page === "new" ? (
        <>
          <WorkHead title={tx("New bill")} back={{ href: HOME, label: "Bills to pay" }} />
          <Suspense fallback={<WorkLoading />}>
            <New />
          </Suspense>
        </>
      ) : (
        <>
          <WorkHead title={tx("Bills to pay")}>
            <Link href={`${HOME}/new`} className="hub-btn">
              {tx("New bill")}
            </Link>
          </WorkHead>
          {q.done === "gone" && <WorkDone words={tx(DONE.gone)} />}
          <WorkFind path={HOME} tabs={TABS} show={show} />
          <Suspense key={`${show}|${q.more}|${q.done}`} fallback={<WorkLoading list />}>
            <List show={show} many={q.more ? 100 : 30} />
          </Suspense>
        </>
      )}
    </div>
  );
}
