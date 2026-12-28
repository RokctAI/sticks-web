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

// /handson/enquiries: people who asked and haven't bought yet; /new, and one of them (agent queue items 347 and 860).

import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { tx } from "@/app/lib/i18n/phrases";

import { getPanel } from "../../person";
import { Facts, WorkDone, WorkFind, WorkHead, WorkLoading, WorkNone, WorkRows, type State } from "../../work/parts";
import { WorkForm, WorkSteps, type Box, type Step } from "../../work/ask";
import { placeOf } from "../../work/place";
import { ask, REFUSALS } from "../../work/result";
import { dayOf, whenOf } from "../../work/when";
import { add, take } from "../actions";

interface At {
  params: Promise<{ at?: string[] }>;
  searchParams: Promise<{ show?: string; done?: string; more?: string }>;
}

interface Enquiry {
  name: string;
  title: string;
  asked: string;
  came: string;
  at: string;
  state: string;
  phone?: string;
  email?: string;
  more?: string[];
  notes?: { text: string; at?: string; by?: string }[];
  steps?: string[];
}

const HOME = "/handson/enquiries";
const hrefOf = (name: string) => `${HOME}/${encodeURIComponent(name)}`;

const TABS = [
  { show: "", label: "Open" },
  { show: "new", label: "New" },
  { show: "talking", label: "Talking" },
  { show: "later", label: "Not now" },
];
const STATES: Record<string, State> = {
  new: { label: "New", tone: "wait" },
  talking: { label: "Talking", tone: "go" },
  later: { label: "Not now", tone: "" },
};
const CAME: Record<string, string> = { phone: "Phoned", visit: "Walked in", email: "By email", website: "From your website" };
const cameOf = (e: Enquiry) => [CAME[e.came] && tx(CAME[e.came]), whenOf(e.at)].filter(Boolean).join(", ");

const DONE: Record<string, string> = { added: "Added.", moved: "Saved.", note: "The note is kept." };

const NEW: Box[] = [
  { key: "title", label: "Name", needed: true },
  { key: "phone", label: "Phone", kind: "phone", half: true },
  { key: "email", label: "Email", kind: "email", half: true },
  { key: "asked", label: "What did they ask?", kind: "long" },
  { key: "came", label: "How they came", kind: "choice", choices: Object.entries(CAME).map(([value, label]) => ({ value, label })) },
];

async function List({ show, many }: { show: string; many: number }) {
  const got = await ask<{ rows: Enquiry[]; more: boolean }>("api.crm.enquiries.list", { show: show || "open", limit: many });
  if (typeof got === "string") return <WorkNone words={REFUSALS[got]} />;
  if (!got.rows.length) return <WorkNone words={show ? "Nothing here fits that." : "Nobody is waiting for an answer."} />;
  return (
    <>
      <WorkRows rows={got.rows.map((e) => ({ key: e.name, href: hrefOf(e.name), title: e.title, note: [e.asked, cameOf(e)].filter(Boolean).join(" · "), state: STATES[e.state] }))} />
      {got.more && many < 100 && (
        <Link className="work-more" scroll={false} href={`${HOME}?${new URLSearchParams({ ...(show ? { show } : {}), more: "100" })}`}>
          {tx("Show more")}
        </Link>
      )}
    </>
  );
}

async function One({ name, done }: { name: string; done?: string }) {
  const e = await ask<Enquiry>("api.crm.enquiries.get", { name });
  const back = { href: HOME, label: "Enquiries" };
  if (typeof e === "string") {
    return (
      <>
        <WorkHead title={tx("Enquiry")} back={back} />
        <WorkNone words={REFUSALS[e]} />
      </>
    );
  }
  const may = e.steps ?? [];
  const steps: Step[] = [
    ...(may.includes("customer") ? [{ key: "customer", label: "Make them a customer", big: true, words: "They move from Enquiries to Customers, with their phone, email and your notes.", go: "Make them a customer" }] : []),
    ...(may.includes("talking") ? TABS.slice(1).filter((t) => t.show !== e.state).map((t) => ({ key: t.show, label: t.show === "talking" ? "We are talking" : t.show === "later" ? "Not now" : "Back to new" })) : []),
    ...(may.includes("note") ? [{ key: "note", label: "Add a note", boxes: [{ key: "note", label: "Your note", kind: "long" as const, needed: true }], go: "Keep the note" }] : []),
  ];
  return (
    <>
      <WorkHead title={e.title} back={back} state={STATES[e.state]} />
      {done && DONE[done] && <WorkDone words={tx(DONE[done])} />}
      <div className="work-record">
        <div className="work-main">
          <section className="hub-card work-card">
            <h2>{tx("What they asked")}</h2>
            {[e.asked, ...(e.more ?? [])].filter(Boolean).map((words, i) => (
              <p key={i} className="work-words">
                {words}
              </p>
            ))}
            <Facts
              facts={[
                { label: "Came", value: cameOf(e) },
                { label: "Phone", value: e.phone ? <a href={`tel:${e.phone.replace(/\s/g, "")}`}>{e.phone}</a> : tx("none yet") },
                { label: "Email", value: e.email ? <a href={`mailto:${e.email}`}>{e.email}</a> : tx("none yet") },
              ]}
            />
          </section>
          {!!e.notes?.length && (
            <section className="hub-card work-card">
              <h2>{tx("Your notes")}</h2>
              <ul className="work-lines">
                {e.notes.map((n, i) => (
                  <li key={i}>
                    <span className="work-words">{n.text}</span>
                    <small>{[n.by, dayOf(n.at)].filter(Boolean).join(", ")}</small>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <div className="work-side">
          <WorkSteps steps={steps} action={take.bind(null, name)}>
            {may.includes("quote") && (
              <Link href={`/handson/quotes/new?enquiry=${encodeURIComponent(name)}`} className="hub-btn">
                {tx("Make a quote")}
              </Link>
            )}
          </WorkSteps>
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
          <WorkHead title={tx("New enquiry")} back={{ href: HOME, label: "Enquiries" }} />
          <WorkForm boxes={NEW} leave={HOME} action={add} />
        </>
      ) : (
        <>
          <WorkHead title={tx("Enquiries")}>
            <Link href={`${HOME}/new`} className="hub-btn">
              {tx("New enquiry")}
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
