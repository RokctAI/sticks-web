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

// /handson/websites: the business's own websites, looked at every hour; /new, and one of them (agent queue item 896).

import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { tx } from "@/app/lib/i18n/phrases";

import { getPanel } from "../../person";
import { Facts, WorkDone, WorkHead, WorkLoading, WorkNone, WorkRows, type State } from "../../work/parts";
import { WorkForm, WorkSteps, type Box } from "../../work/ask";
import { placeOf } from "../../work/place";
import { ask, REFUSALS } from "../../work/result";
import { dayOf, todayIs, whenOf } from "../../work/when";
import { add, take } from "../actions";

interface At {
  params: Promise<{ at?: string[] }>;
  searchParams: Promise<{ show?: string; done?: string; more?: string }>;
}

interface Site {
  name: string;
  title: string;
  state: string;
  since?: string | null;
  looked?: string | null;
  /** The last day its safe lock (https) is good. */
  lock?: string | null;
  /** These three only once a hosting server reports them. */
  backup?: string | null;
  used?: number | null;
  boxes?: number | null;
}

const HOME = "/handson/websites";
const DONE: Record<string, string> = { added: "Added.", gone: "It is off your list." };
const stateOf = (s: Site): State => (s.state === "works" ? { label: "Works", tone: "go" } : s.state === "down" ? { label: "Down", tone: "alert" } : { label: "Not looked at yet", tone: "" });
const room = (mb: number) => (mb >= 1024 ? `${Math.round(mb / 102.4) / 10} GB` : `${Math.round(mb)} MB`);
const read = () => ask<{ rows: Site[]; can_add: boolean }>("api.hosting.sites.list", {});

const NEW: Box[] = [{ key: "domain", label: "What is its address?", needed: true, hint: "Like sunnybakery.co.za. We open it every hour to see whether it works." }];

async function List({ done }: { done?: string }) {
  const got = await read();
  return (
    <>
      <WorkHead title={tx("My websites")}>
        {typeof got !== "string" && got.can_add && (
          <Link href={`${HOME}/new`} className="hub-btn">
            {tx("Add a website")}
          </Link>
        )}
      </WorkHead>
      {done && DONE[done] && <WorkDone words={tx(DONE[done])} />}
      {typeof got === "string" ? (
        <WorkNone words={REFUSALS[got]} />
      ) : got.rows.length ? (
        <WorkRows rows={got.rows.map((s) => ({ key: s.name, href: `${HOME}/${encodeURIComponent(s.name)}`, title: s.title, note: s.state === "down" ? tx("since {when}").replace("{when}", whenOf(s.since)) : s.looked ? tx("looked at {when}").replace("{when}", whenOf(s.looked)) : "", state: stateOf(s) }))} />
      ) : (
        <WorkNone words="You have no websites here yet. Add yours, and you see here when it stops working." />
      )}
    </>
  );
}

async function One({ name }: { name: string }) {
  const got = await read(), back = { href: HOME, label: "My websites" };
  const s = typeof got === "string" ? undefined : got.rows.find((r) => r.name === name);
  if (typeof got === "string" || !s) {
    return (
      <>
        <WorkHead title={tx("Website")} back={back} />
        <WorkNone words={REFUSALS[typeof got === "string" ? got : "gone"]} />
      </>
    );
  }
  const lock = s.lock ? tx(s.lock.slice(0, 10) < todayIs() ? "ended {day}" : "good until {day}").replace("{day}", dayOf(s.lock)) : tx("none yet");
  return (
    <>
      <WorkHead title={s.title} back={back} state={stateOf(s)} />
      <div className="work-record">
        <div className="work-main">
          <section className="hub-card work-card work-bare">
            <Facts
              facts={[
                ...(s.since ? [{ label: s.state === "down" ? "Down since" : "Works since", value: whenOf(s.since) }] : []),
                { label: "Safe lock (https)", value: lock },
                ...(s.looked ? [{ label: "Last look", value: whenOf(s.looked) }] : []),
                ...(s.backup ? [{ label: "Last backup", value: whenOf(s.backup) }] : []),
                ...(s.used != null ? [{ label: "Room used", value: room(s.used) }] : []),
                ...(s.boxes != null ? [{ label: "Email boxes", value: s.boxes }] : []),
              ]}
            />
          </section>
        </div>
        <div className="work-side">
          <WorkSteps steps={got.can_add ? [{ key: "gone", label: "Take it off the list", words: "The website itself stays as it is. We stop looking at it.", go: "Take it off the list" }] : []} action={take.bind(null, name)}>
            <a href={`https://${s.title}`} target="_blank" rel="noopener noreferrer" className="hub-btn">
              {tx("Open the website")}
            </a>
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
  if (place.page === "new") {
    return (
      <div className="work">
        <WorkHead title={tx("Add a website")} back={{ href: HOME, label: "My websites" }} />
        <WorkForm boxes={NEW} go="Add it" leave={HOME} action={add} />
      </div>
    );
  }
  return (
    <div className="work">
      <Suspense key={`${place.name}|${q.done}`} fallback={<WorkLoading list={place.page === "list"} />}>
        {place.page === "record" ? <One name={place.name!} /> : <List done={q.done} />}
      </Suspense>
    </div>
  );
}
