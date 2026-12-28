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

// /handson/problems: what customers complained about, until it is solved; /new, and one of them (agent queue item 896).

import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { tx } from "@/app/lib/i18n/phrases";

import { getPanel } from "../../person";
import { Facts, WorkDone, WorkFind, WorkHead, WorkLoading, WorkNone, WorkPart, WorkRows, type State } from "../../work/parts";
import { WorkForm, WorkSteps, type Box, type Step } from "../../work/ask";
import { placeOf } from "../../work/place";
import { ask, REFUSALS } from "../../work/result";
import { dayOf, whenOf } from "../../work/when";
import { add, take } from "../actions";

interface At {
  params: Promise<{ at?: string[] }>;
  searchParams: Promise<{ show?: string; done?: string; more?: string }>;
}

interface Problem {
  name: string;
  title: string;
  who: string;
  at: string;
  state: "new" | "busy" | "solved";
  days: number;
  said?: string;
  customer?: string;
  email?: string;
  phone?: string;
  came?: string;
  paper?: { kind: string; name: string } | null;
  since?: string;
  happened?: { kind: string; text: string; at: string; by: string }[];
  steps?: string[];
}

const HOME = "/handson/problems";
/** From this many days on an open problem stands in red. */
const TOO_LONG = 4;
const TABS = [
  { show: "", label: "Open" },
  { show: "new", label: "New" },
  { show: "solved", label: "Solved" },
];
const CAME: Record<string, string> = { phone: "Phone", email: "Email", visit: "A visit", website: "Your website" };
const DONE: Record<string, string> = { added: "Added.", solved: "Marked as solved.", open: "It is open again.", note: "The note is kept." };

function stateOf(p: Problem): State {
  if (p.state === "solved") return { label: "Solved", tone: "go" };
  if (p.days >= TOO_LONG) return { label: tx("{n} days open").replace("{n}", String(p.days)), tone: "alert" };
  return p.state === "new" ? { label: "New", tone: "wait" } : { label: "Busy with it", tone: "go" };
}

const NEW: Box[] = [
  { key: "title", label: "What is wrong, in one line", needed: true },
  { key: "who", label: "Customer" },
  { key: "said", label: "What they said", kind: "long" },
  { key: "came", label: "How it came", kind: "choice", choices: Object.entries(CAME).map(([value, label]) => ({ value, label })) },
];

const rowOf = (p: Problem) => ({ key: p.name, href: `${HOME}/${encodeURIComponent(p.name)}`, title: p.title, note: [p.who, whenOf(p.at)].filter(Boolean).join(" · "), state: stateOf(p) });

async function List({ show, many }: { show: string; many: number }) {
  const got = await ask<{ rows: Problem[]; solved: Problem[]; more: boolean }>("api.support.problems.list", { show: show || "open", limit: many });
  if (typeof got === "string") return <WorkNone words={REFUSALS[got]} />;
  return (
    <>
      {got.rows.length ? <WorkRows rows={got.rows.map(rowOf)} /> : <WorkNone words={show ? "Nothing here fits that." : "No customer waits for you."} />}
      {got.more && many < 100 && (
        <Link className="work-more" scroll={false} href={`${HOME}?${new URLSearchParams({ ...(show ? { show } : {}), more: "100" })}`}>
          {tx("Show more")}
        </Link>
      )}
      {!show && got.solved.length > 0 && (
        <>
          <WorkPart words={tx("Solved this month")} />
          <WorkRows rows={got.solved.map(rowOf)} />
        </>
      )}
    </>
  );
}

async function One({ name, done }: { name: string; done?: string }) {
  const p = await ask<Problem>("api.support.problems.get", { name });
  const back = { href: HOME, label: "Customer problems" };
  if (typeof p === "string") {
    return (
      <>
        <WorkHead title={tx("Customer problem")} back={back} />
        <WorkNone words={REFUSALS[p]} />
      </>
    );
  }
  const may = p.steps ?? [];
  const steps: Step[] = [
    ...(may.includes("solved") ? [{ key: "solved", label: "It is solved", big: true }] : []),
    ...(may.includes("note") ? [{ key: "note", label: "Add a note", big: !may.includes("solved"), boxes: [{ key: "note", label: "Your note", kind: "long" as const, needed: true }], go: "Keep the note" }] : []),
    ...(may.includes("open") ? [{ key: "open", label: "Open it again" }] : []),
  ];
  return (
    <>
      <WorkHead title={p.title} back={back} state={stateOf(p)} />
      {done && DONE[done] && <WorkDone words={tx(DONE[done])} />}
      <div className="work-record">
        <div className="work-main">
          <section className="hub-card work-card">
            {p.said && <p className="work-words">{p.said}</p>}
            <Facts
              facts={[
                ...(p.who ? [{ label: "Customer", value: p.customer ? <Link href={`/handson/customers/${encodeURIComponent(p.customer)}`}>{p.who}</Link> : p.who }] : []),
                ...(p.phone ? [{ label: "Phone", value: <a href={`tel:${p.phone.replace(/\s/g, "")}`}>{p.phone}</a> }] : []),
                ...(p.email ? [{ label: "Email", value: <a href={`mailto:${p.email}`}>{p.email}</a> }] : []),
                ...(p.paper ? [{ label: "About", value: <Link href={`/handson/${p.paper.kind}/${encodeURIComponent(p.paper.name)}`}>{p.paper.name}</Link> }] : []),
                { label: "Since", value: dayOf(p.since ?? p.at) },
                ...(p.came && CAME[p.came] ? [{ label: "How it came", value: tx(CAME[p.came]) }] : []),
              ]}
            />
          </section>
          {!!p.happened?.length && (
            <section className="hub-card work-card">
              <h2>{tx("What happened")}</h2>
              <ul className="work-lines">
                {p.happened.map((h, i) => (
                  <li key={i}>
                    <span className="work-words">{h.text}</span>
                    <small>{[h.by, whenOf(h.at)].filter(Boolean).join(", ")}</small>
                  </li>
                ))}
              </ul>
            </section>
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
          <WorkHead title={tx("New problem")} back={{ href: HOME, label: "Customer problems" }} />
          <WorkForm boxes={NEW} leave={HOME} action={add} />
        </>
      ) : (
        <>
          <WorkHead title={tx("Customer problems")}>
            <Link href={`${HOME}/new`} className="hub-btn">
              {tx("New problem")}
            </Link>
          </WorkHead>
          <WorkFind path={HOME} tabs={TABS} show={show} />
          <Suspense key={`${show}|${q.more}`} fallback={<WorkLoading list />}>
            <List show={show} many={q.more ? 100 : 30} />
          </Suspense>
        </>
      )}
    </div>
  );
}
