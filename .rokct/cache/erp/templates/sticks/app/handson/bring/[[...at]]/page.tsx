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

// /handson/bring: a business that ran on another system brings its customers, suppliers, products and people over (agent queue
// item 1082, Ray 2026-12-26: "Build it"); and one file, to look over, to say yes to and to undo.

import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { tx } from "@/app/lib/i18n/phrases";

import { getPanel } from "../../person";
import { Facts, WorkDone, WorkFind, WorkHead, WorkLoading, WorkNone, WorkPart, WorkRows, type State } from "../../work/parts";
import { WorkSteps, type Step } from "../../work/ask";
import { placeOf } from "../../work/place";
import { ask, REFUSALS } from "../../work/result";
import { dayOf } from "../../work/when";
import { take } from "../actions";
import { HOME, listHref, type Brief, type Brought, type Line, type Move } from "../lists";
import { Again, Columns, HandIn, Lines } from "../parts";

interface At {
  params: Promise<{ at?: string[] }>;
  searchParams: Promise<{ show?: string; done?: string; start?: string }>;
}

const PAGE = 50;
const TABS: { show: Line["state"]; label: string }[] = [
  { show: "new", label: "New" },
  { show: "double", label: "Look like yours" },
  { show: "wrong", label: "Can't be read" },
  { show: "total", label: "Totals" },
];

const stateOf = (b: Brief): State =>
  b.state === "made" ? { label: tx("{number} added").replace("{number}", String(b.made)), tone: "go" } : { label: b.state === "making" ? "Being added" : "Look it over", tone: "wait" };

async function List() {
  const got = await ask<Move>("api.bring_over.state", {});
  if (typeof got === "string") return <WorkNone words={REFUSALS[got]} />;
  if (!got.can) return <WorkNone words={REFUSALS.closed} />;
  return (
    <>
      <div className="work-record">
        <HandIn kinds={got.kinds} />
        <section className="hub-card work-card">
          <h2>{tx("From your old system, or from Excel")}</h2>
          <p className="hub-muted">{tx("One file is one list. You look it over before anything is added, and you can undo it in one go for 30 days.")}</p>
          <p className="hub-muted">{tx("Old invoices stay in your old system. Bank details never come from a file.")}</p>
        </section>
      </div>
      {got.lists.length > 0 && (
        <>
          <WorkPart words={tx("Your files")} />
          <WorkRows rows={got.lists.map((b) => ({ key: b.name, href: listHref(b.name), title: tx(b.title), note: [b.file, dayOf(b.at)].filter(Boolean).join(" · "), state: stateOf(b) }))} />
        </>
      )}
    </>
  );
}

function Open({ b, show, start }: { b: Brought; show: string; start: number }) {
  const counts = b.counts!, bring = b.bring ?? 0, missing = b.columns!.some((c) => c.needed && c.column === null);
  const tabs = [{ show: "", label: "All" }, ...TABS.filter((t) => counts[t.show]).map((t) => ({ show: t.show as string, label: `${tx(t.label)} ${counts[t.show]}` }))];
  const link = (to: number) => `${listHref(b.name)}?${new URLSearchParams({ ...(show ? { show } : {}), ...(to ? { start: String(to) } : {}) })}`;
  const steps: Step[] = [
    ...(!missing && bring
      ? [{
          key: "yes", big: true, label: bring === 1 ? "Add this one" : tx("Add these {number}").replace("{number}", String(bring)), go: "Yes, add them",
          words: "They all go in together. You can undo it in one go for 30 days, as long as nothing was built on them.",
        }]
      : []),
    { key: "drop", label: "Take this file away", go: "Take this file away", words: "Nothing was added from it, so nothing else changes." },
  ];
  return (
    <>
      {b.stopped && <p role="alert" className="work-problem">{b.stopped}</p>}
      <div className="work-record">
        <div className="work-main">
          {missing ? (
            <section className="hub-card work-card">
              <p>{tx("We couldn't tell which column this is. Pick the right one.")}</p>
              <Columns name={b.name} columns={b.columns!} heads={b.heads!} only />
            </section>
          ) : (
            <>
              <WorkFind path={listHref(b.name)} tabs={tabs} show={show} />
              <Lines name={b.name} rows={b.rows!} />
              {(start > 0 || b.more) && (
                <div className="work-quiet">
                  {start > 0 && <Link href={link(Math.max(start - PAGE, 0))}>{tx("Earlier lines")}</Link>}
                  {b.more && <Link href={link(start + PAGE)}>{tx("Next lines")}</Link>}
                </div>
              )}
            </>
          )}
        </div>
        <div className={missing ? "work-side" : "work-side is-first"}>
          <WorkSteps steps={steps} action={take.bind(null, b.name, b.seen!)} />
          {!missing && (
            <details className="hub-card work-card work-open">
              <summary>
                <h2>{tx("Is each column right?")}</h2>
              </summary>
              <Columns name={b.name} columns={b.columns!} heads={b.heads!} />
            </details>
          )}
          <p className="hub-muted">
            {b.until && tx("Nothing is added yet. This file goes by itself on {day}.").replace("{day}", dayOf(b.until))}{" "}
            {!!b.other_sheets && tx("Only the tab “{name}” was read.").replace("{name}", b.sheet ?? "")}
          </p>
        </div>
      </div>
    </>
  );
}

function Made({ b }: { b: Brought }) {
  const words = [
    tx("Everything that came from this file is taken out again. The file stays, so you can put it right and add it once more."),
    ...(b.changed ? [tx("{number} of them were changed since; those changes go too.").replace("{number}", String(b.changed))] : []),
  ].join(" ");
  return (
    <div className="work-record">
      <section className="hub-card work-card">
        <Facts facts={[{ label: "Added", value: b.made }, { label: "File", value: b.file }, ...(b.can_undo && b.until ? [{ label: "You can undo it until", value: dayOf(b.until) }] : [])]} />
        {b.used && (
          <p className="hub-muted">
            {tx("It can't be undone in one go any more, because you work with it already:")} {b.used}
          </p>
        )}
      </section>
      {b.can_undo && <WorkSteps steps={[{ key: "undo", label: "Undo all of it", big: true, go: "Yes, undo it", words }]} action={take.bind(null, b.name, "")} />}
    </div>
  );
}

async function One({ name, show, start, done }: { name: string; show: string; start: number; done?: string }) {
  const b = await ask<Brought & { problem?: string }>("api.bring_over.get", { name, show, start });
  const back = { href: HOME, label: "Bring your lists over" };
  if (typeof b === "string" || b.problem) {
    return (
      <>
        <WorkHead title={tx("Bring your lists over")} back={back} />
        <WorkNone words={typeof b === "string" ? REFUSALS[b] : b.problem!} />
      </>
    );
  }
  return (
    <>
      <WorkHead title={tx(b.title)} back={back} state={stateOf(b)} />
      {done === "undo" && b.state === "open" && <WorkDone words={tx("It is all taken out again.")} />}
      {b.state === "making" ? (
        <>
          <Again />
          <p className="work-note" role="status">{tx("Adding them now. You can leave this page, it goes on by itself.")}</p>
          <WorkLoading list />
        </>
      ) : b.state === "made" ? (
        <Made b={b} />
      ) : (
        <Open b={b} show={show} start={start} />
      )}
    </>
  );
}

export default async function Page({ params, searchParams }: At) {
  await getPanel(); // signed in, or on to the sign-in page
  const [{ at }, q] = await Promise.all([params, searchParams]);
  const place = placeOf(at);
  if (!place || place.page === "edit" || place.page === "new") notFound();
  const show = TABS.some((t) => t.show === q.show) ? q.show! : "", start = Math.max(0, Math.floor(Number(q.start) || 0));
  return (
    <div className="work">
      {place.page === "record" ? (
        <Suspense key={`${place.name}|${show}|${start}|${q.done}`} fallback={<WorkLoading />}>
          <One name={place.name!} show={show} start={start} done={q.done} />
        </Suspense>
      ) : (
        <>
          <WorkHead title={tx("Bring your lists over")} back={{ href: "/handson/business", label: "Your business" }} />
          {q.done === "gone" && <WorkDone words={tx("The file is gone.")} />}
          <Suspense key={q.done} fallback={<WorkLoading />}>
            <List />
          </Suspense>
        </>
      )}
    </div>
  );
}
