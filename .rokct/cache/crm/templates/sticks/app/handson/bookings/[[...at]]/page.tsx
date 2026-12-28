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

// /handson/bookings: who comes and when, by day; /new, and one of them (agent queue items 347 and 861).

import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { tx } from "@/app/lib/i18n/phrases";

import { getPanel } from "../../person";
import { Facts, WorkDone, WorkHead, WorkLoading, WorkNone, WorkPart, WorkRows, type State } from "../../work/parts";
import { WorkForm, WorkSteps, type Step } from "../../work/ask";
import { daysOn } from "../../work/amounts";
import { clockOf, placeOf } from "../../work/place";
import { ask, REFUSALS } from "../../work/result";
import { dayName, todayIs } from "../../work/when";
import { save, take } from "../actions";

interface At {
  params: Promise<{ at?: string[] }>;
  searchParams: Promise<{ from?: string; done?: string }>;
}

interface Booking {
  name: string;
  title: string;
  what: string;
  at: string;
  state: "open" | "asked" | "came" | "missed" | "cancelled";
  phone?: string;
  email?: string;
}
interface Listed {
  rows: Booking[];
  today: string;
  now: string;
  can_add: boolean;
  can_change: boolean;
  /** Whoever is booked gets an email when it changes. */
  tells: boolean;
}

const HOME = "/handson/bookings";
const DONE: Record<string, string> = { added: "Booked.", moved: "Moved.", came: "Marked: they came.", missed: "Marked: they didn't come.", open: "Saved.", cancel: "Cancelled." };

const STATES: Partial<Record<Booking["state"], State>> = {
  came: { label: "Came", tone: "go" },
  missed: { label: "Didn't come", tone: "alert" },
  cancelled: { label: "Cancelled", tone: "" },
};
const stateOf = (b: Booking, now: string): State | undefined => STATES[b.state] ?? (b.at < now ? { label: "Did they come?", tone: "wait" } : undefined);

const firstLetter = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

const boxes = (b?: Booking) => [
  ...(b ? [] : [{ key: "title", label: "Who is coming?", needed: true }, { key: "what", label: "What for" }]),
  { key: "day", label: "Day", kind: "day" as const, half: true, needed: true, value: b?.at.slice(0, 10) ?? todayIs(), min: todayIs() },
  { key: "time", label: "Time", kind: "time" as const, half: true, needed: true, value: b ? clockOf(b.at) : "09:00" },
  ...(b ? [] : [{ key: "phone", label: "Phone", kind: "phone" as const, half: true }, { key: "email", label: "Email", kind: "email" as const, half: true }]),
];

/** How many days stand on a page. */
const SPAN = 14;
const read = (start: string | undefined, days: number) => ask<Listed>("api.crm.bookings.list", { ...(start ? { start } : {}), days });
const isDay = (text?: string) => (/^\d{4}-\d\d-\d\d$/.test(text ?? "") ? text : undefined);

async function Days({ from }: { from?: string }) {
  const got = await read(from, SPAN);
  if (typeof got === "string") return <WorkNone words={REFUSALS[got]} />;
  const start = from ?? got.today, days = [...new Set(got.rows.map((b) => b.at.slice(0, 10)))].sort();
  return (
    <>
      {!days.length && <WorkNone words="Nobody is booked in these two weeks." />}
      {days.map((day) => (
        <section key={day} className="contents">
          <WorkPart words={firstLetter(dayName(day))} />
          <WorkRows
            rows={got.rows
              .filter((b) => b.at.startsWith(day))
              .sort((a, b) => a.at.localeCompare(b.at))
              .map((b) => ({ key: b.name, href: `${HOME}/${encodeURIComponent(b.name)}?from=${day}`, title: `${clockOf(b.at)}  ${b.title}`, note: b.what, state: stateOf(b, got.now) }))}
          />
        </section>
      ))}
      <nav className="work-quiet" aria-label={tx("Other days")}>
        <Link href={`${HOME}?from=${daysOn(start, -SPAN)}`}>{tx("Two weeks before")}</Link>
        <Link href={`${HOME}?from=${daysOn(start, SPAN)}`}>{tx("Two weeks after")}</Link>
      </nav>
    </>
  );
}

async function One({ name, day }: { name: string; day?: string }) {
  const got = await read(day, day ? 1 : 62), back = { href: HOME, label: "Bookings" };
  const b = typeof got === "string" ? undefined : got.rows.find((r) => r.name === name);
  if (typeof got === "string" || !b) {
    return (
      <>
        <WorkHead title={tx("Booking")} back={back} />
        <WorkNone words={REFUSALS[typeof got === "string" ? got : "gone"]} />
      </>
    );
  }
  const steps: Step[] = !got.can_change
    ? []
    : b.state === "open" || b.state === "asked"
      ? [
          ...(b.at.slice(0, 10) <= got.today ? [{ key: "came", label: "They came", big: true }, { key: "missed", label: "They didn't come", big: true }] : []),
          { key: "move", label: "Another day or time", big: true, boxes: boxes(b), words: got.tells ? "They get an email with the new time." : "They aren't told by themselves: call or email after you save.", go: "Save" },
          { key: "cancel", label: "Cancel it", words: got.tells ? "The time is free again. They get an email." : "The time is free again. They aren't told by themselves: call or email them.", go: "Cancel the booking" },
        ]
      : [{ key: "open", label: "Take that back" }];
  return (
    <>
      <WorkHead title={b.title} back={back} state={stateOf(b, got.now)} />
      <div className="work-record">
        <div className="work-main">
          <section className="hub-card work-card">
            <p className="work-figure">{`${firstLetter(dayName(b.at))} ${clockOf(b.at)}`}</p>
            <Facts
              facts={[
                ...(b.what ? [{ label: "What for", value: b.what }] : []),
                { label: "Phone", value: b.phone ? <a href={`tel:${b.phone.replace(/\s/g, "")}`}>{b.phone}</a> : tx("none yet") },
                { label: "Email", value: b.email ? <a href={`mailto:${b.email}`}>{b.email}</a> : tx("none yet") },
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
      {place.page === "record" ? (
        <Suspense key={place.name} fallback={<WorkLoading />}>
          <One name={place.name!} day={isDay(q.from)} />
        </Suspense>
      ) : place.page === "new" ? (
        <>
          <WorkHead title={tx("New booking")} back={{ href: HOME, label: "Bookings" }} />
          <WorkForm boxes={boxes()} go="Save the booking" leave={HOME} action={save.bind(null, null)} />
        </>
      ) : (
        <>
          <WorkHead title={tx("Bookings")}>
            <Link href={`${HOME}/new`} className="hub-btn">
              {tx("New booking")}
            </Link>
          </WorkHead>
          {q.done && DONE[q.done] && <WorkDone words={tx(DONE[q.done])} />}
          <Suspense key={`${q.done}|${q.from}`} fallback={<WorkLoading list />}>
            <Days from={isDay(q.from)} />
          </Suspense>
        </>
      )}
    </div>
  );
}
