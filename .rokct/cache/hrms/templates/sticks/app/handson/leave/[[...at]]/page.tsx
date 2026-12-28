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

// /handson/leave: who is off and who asks, for whoever looks after the staff; somebody of the staff sees their own days only.
// /new asks for days, and one request is answered or taken back (agent queue items 346 and 861).

import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { tx } from "@/app/lib/i18n/phrases";

import { getPanel } from "../../person";
import { Facts, WorkDone, WorkHead, WorkLoading, WorkNone, WorkPart, WorkRows, type State } from "../../work/parts";
import { daysOn } from "../../work/amounts";
import { WorkForm, WorkSteps, type Box, type Step } from "../../work/ask";
import { placeOf } from "../../work/place";
import { ask, REFUSALS } from "../../work/result";
import { dayOf, todayIs } from "../../work/when";
import { askFor, take } from "../actions";

interface At {
  params: Promise<{ at?: string[] }>;
  searchParams: Promise<{ show?: string; done?: string; more?: string }>;
}

interface Leave {
  name: string;
  title: string;
  from: string;
  to: string;
  days: number;
  type: string;
  why?: string;
  said?: string;
  state: "asked" | "yes" | "no";
  back?: string;
}
interface Mine {
  left: number | null;
  types: { name: string }[];
  rows: Leave[];
}
interface Listed {
  /** This person looks after the staff. */
  all: boolean;
  waiting: Leave[];
  off: Leave[];
  coming: Leave[];
  left: { name: string; title: string; days: number }[];
  staff: { name: string; title: string }[];
  mine: Mine | null;
}
type Asked = Leave & { left: number | null; after: number | null; others: string[]; can_answer: boolean };

const HOME = "/handson/leave";
const STATES: Record<Leave["state"], State> = { asked: { label: "Waiting", tone: "wait" }, yes: { label: "Approved", tone: "go" }, no: { label: "Not approved", tone: "alert" } };
const DONE: Record<string, string> = { asked: "Asked. You see the answer here.", added: "Written down.", yes: "Approved. They see it on their own page.", no: "They see your answer on their own page.", back: "Taken back." };

const daysOf = (n: number) => (n === 1 ? tx("1 day") : tx("{n} days").replace("{n}", String(n)));
/** The first and the last day; the first leaves out the month or the year that both have, as in "4 to 5 Jan 2027". */
const spanOf = (l: Leave) => {
  const [from, to] = [dayOf(l.from), dayOf(l.to)];
  if (l.from === l.to) return to;
  const same = l.from.slice(0, 7) === l.to.slice(0, 7) ? from.split(" ")[0] : l.from.slice(0, 4) === l.to.slice(0, 4) ? from.split(" ").slice(0, 2).join(" ") : from;
  return tx("{from} to {to}").replace("{from}", same).replace("{to}", to);
};
const noteOf = (l: Leave) => `${spanOf(l)}, ${daysOf(l.days)}`;
const read = () => ask<Listed>("api.hr.leave.list", {});

function Own({ mine }: { mine: Mine }) {
  return (
    <>
      {mine.left != null && <p className="work-note">{tx("You have {n} left this year.").replace("{n}", daysOf(mine.left))}</p>}
      {mine.rows.length ? (
        <WorkRows rows={mine.rows.map((l) => ({ key: l.name, href: `${HOME}/${encodeURIComponent(l.name)}`, title: spanOf(l), note: [daysOf(l.days), l.said].filter(Boolean).join(" · "), state: STATES[l.state] }))} />
      ) : (
        <WorkNone words="You have asked for no days off yet." />
      )}
    </>
  );
}

function List({ got }: { got: Listed }) {
  const rowsOf = (rows: Leave[], note: (l: Leave) => string, state?: State) => <WorkRows rows={rows.map((l) => ({ key: l.name, href: `${HOME}/${encodeURIComponent(l.name)}`, title: l.title, note: note(l), state }))} />;
  return (
    <>
      {(got.all || got.waiting.length > 0) && (
        <>
          <WorkPart words={tx("Waiting for you")} />
          {got.waiting.length ? rowsOf(got.waiting, (l) => tx("Asks for {days}").replace("{days}", noteOf(l)), { label: "New", tone: "wait" }) : <WorkNone words="Nobody is asking for days off." />}
        </>
      )}
      {got.off.length > 0 && (
        <>
          <WorkPart words={tx("Off now")} />
          {rowsOf(got.off, (l) => (l.back ? tx("Back on {day}").replace("{day}", dayOf(l.back)) : noteOf(l)))}
        </>
      )}
      {got.coming.length > 0 && (
        <>
          <WorkPart words={tx("Coming up")} />
          {rowsOf(got.coming, noteOf, STATES.yes)}
        </>
      )}
      {got.left.length > 0 && (
        <section className="hub-card work-card">
          <h2>{tx("Days left this year")}</h2>
          <Facts facts={got.left.map((l) => ({ label: l.title, value: daysOf(l.days) }))} />
        </section>
      )}
      {got.mine && (
        <>
          {got.all && <WorkPart words={tx("Your own leave")} />}
          <Own mine={got.mine} />
        </>
      )}
    </>
  );
}

function boxesFor(got: Listed): Box[] {
  const day = daysOn(todayIs(), 7);
  return [
    ...(got.all && got.staff.length ? [{ key: "employee", label: "Who is off?", kind: "choice" as const, choices: got.staff.map((s) => ({ value: s.name, label: s.title })) }] : []),
    { key: "from", label: "First day", kind: "day", half: true, needed: true, value: day },
    { key: "to", label: "Last day", kind: "day", half: true, needed: true, value: day },
    ...(!got.all && (got.mine?.types.length ?? 0) > 1 ? [{ key: "type", label: "Kind of leave", kind: "choice" as const, choices: got.mine!.types.map((t) => ({ value: t.name, label: t.name })) }] : []),
    { key: "why", label: "Why", kind: "long", hint: "If you want to say." },
  ];
}

async function All({ page, done }: { page: "list" | "new"; done?: string }) {
  const got = await read();
  if (typeof got === "string") {
    return (
      <>
        <WorkHead title={tx("Leave")} />
        <WorkNone words={REFUSALS[got]} />
      </>
    );
  }
  const title = got.all ? "Staff leave" : "Your leave", may = got.all ? got.staff.length > 0 : !!got.mine?.types.length;
  if (page === "new") {
    return (
      <>
        <WorkHead title={tx(got.all ? "Write leave down" : "Ask for days off")} back={{ href: HOME, label: title }} />
        {may ? <WorkForm boxes={boxesFor(got)} go={got.all ? "Save" : "Ask for these days"} leave={HOME} action={askFor} /> : <WorkNone words={REFUSALS.closed} />}
      </>
    );
  }
  return (
    <>
      <WorkHead title={tx(title)}>
        {may && (
          <Link href={`${HOME}/new`} className="hub-btn">
            {tx(got.all ? "Write leave down" : "Ask for days off")}
          </Link>
        )}
      </WorkHead>
      {done && DONE[done] && <WorkDone words={tx(DONE[done])} />}
      <List got={got} />
    </>
  );
}

async function One({ name }: { name: string }) {
  const [l, got] = await Promise.all([ask<Asked>("api.hr.leave.get", { name }), read()]);
  const back = { href: HOME, label: typeof got !== "string" && !got.all ? "Your leave" : "Staff leave" };
  if (typeof l === "string") {
    return (
      <>
        <WorkHead title={tx("Leave")} back={back} />
        <WorkNone words={REFUSALS[l]} />
      </>
    );
  }
  const own = typeof got !== "string" && !!got.mine?.rows.some((r) => r.name === name);
  const steps: Step[] = l.state !== "asked" ? [] : [
    ...(l.can_answer
      ? [
          { key: "yes", label: "Say yes", big: true },
          { key: "no", label: "Say no", big: true, boxes: [{ key: "reason", label: "Why not?", kind: "long" as const, needed: true, hint: "They see your answer, and can ask for other days." }], go: "Send the answer" },
        ]
      : []),
    ...(own ? [{ key: "back", label: "Take it back", words: "Take this request back?", go: "Take it back" }] : []),
  ];
  return (
    <>
      <WorkHead title={own ? spanOf(l) : l.title} back={back} state={STATES[l.state]} />
      <div className="work-record">
        <div className="work-main">
          <section className="hub-card work-card">
            <p className="work-figure">{daysOf(l.days)}</p>
            <Facts
              facts={[
                { label: "Days", value: spanOf(l) },
                ...(l.why ? [{ label: "Why", value: l.why }] : []),
                ...(l.left != null ? [{ label: "Days left", value: l.left }] : []),
                ...(l.after != null ? [{ label: "Left after this", value: l.after }] : []),
                ...(l.can_answer ? [{ label: "Others off then", value: l.others.length ? l.others.join(", ") : tx("nobody") }] : []),
                ...(l.said ? [{ label: "The answer", value: l.said }] : []),
              ]}
            />
          </section>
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
  return (
    <div className="work">
      <Suspense key={`${place.name}|${place.page}|${q.done}`} fallback={<WorkLoading list={place.page === "list"} />}>
        {place.page === "record" ? <One name={place.name!} /> : <All page={place.page} done={q.done} />}
      </Suspense>
    </div>
  );
}
