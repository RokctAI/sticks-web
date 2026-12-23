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

// What every work page is made of (Ray 2026-12-23: "if their sticks credit is
// finished how will they do things manually?"): a heading, a list to search,
// a record's facts. The pages themselves come from the SDK whose job they are;
// they draw with these, so all of them look and behave the same.

import type { ReactNode } from "react";
import Link from "next/link";
import { RiArrowLeftLine, RiCheckLine, RiSearchLine } from "@remixicon/react";

import { tx } from "@/app/lib/i18n/phrases";

import "./work.css";

export type Tone = "go" | "wait" | "alert" | "";
export interface State {
  label: string;
  tone: Tone;
}

export interface Row {
  key: string;
  href: string;
  title: string;
  note?: string;
  amount?: string;
  state?: State;
}

export function StateTag({ label, tone }: State) {
  return (
    <span className={tone ? `work-state tone-${tone}` : "work-state"}>
      <i aria-hidden="true" />
      {tx(label)}
    </span>
  );
}

export function WorkHead({ title, back, state, children }: { title: string; back?: { href: string; label: string }; state?: State; children?: ReactNode }) {
  return (
    <header className="work-head">
      {back && (
        <Link href={back.href} className="hub-kicker">
          <RiArrowLeftLine className="h-5 w-5" />
          {tx(back.label)}
        </Link>
      )}
      <div className="work-title">
        <h1 className="text-3xl md:text-4xl">{title}</h1>
        {state && <StateTag {...state} />}
        {children}
      </div>
    </header>
  );
}

/** A search box, and for documents the ways to narrow the list. Both live in the address, so Back works. */
export function WorkFind({ path, search, tabs, show = "" }: { path: string; search: string; tabs?: { show: string; label: string }[]; show?: string }) {
  const at = (to: string) => {
    const q = new URLSearchParams({ ...(to ? { show: to } : {}), ...(search ? { search } : {}) }).toString();
    return q ? `${path}?${q}` : path;
  };
  return (
    <div className={tabs ? "work-find has-tabs" : "work-find"}>
      <form action={path} role="search" className="work-search">
        <RiSearchLine aria-hidden="true" />
        <input type="search" name="search" defaultValue={search} placeholder={tx("Search")} aria-label={tx("Search")} className="hub-input" />
        {show && <input type="hidden" name="show" value={show} />}
      </form>
      {tabs && (
        <nav className="work-tabs" aria-label={tx("Show")}>
          {tabs.map((t) => (
            <Link key={t.show} href={at(t.show)} aria-current={t.show === show ? "true" : undefined}>
              {tx(t.label)}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}

export function WorkRows({ rows }: { rows: Row[] }) {
  return (
    <ul className="hub-card work-rows">
      {rows.map((r) => (
        <li key={r.key}>
          <Link href={r.href} className="work-row">
            <b>{r.title}</b>
            <strong>{r.amount}</strong>
            <small>{r.note}</small>
            <span>{r.state && <StateTag {...r.state} />}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Nothing to show yet, or nothing that fits the search. */
export function WorkNone({ words, children }: { words: string; children?: ReactNode }) {
  return (
    <div className="hub-card work-none">
      <p>{tx(words)}</p>
      {children}
    </div>
  );
}

export function Facts({ facts }: { facts: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="work-facts">
      {facts.map((f) => (
        <div key={f.label}>
          <dt>{tx(f.label)}</dt>
          <dd>{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What just happened, over the page it happened to. */
export function WorkDone({ words }: { words: string }) {
  return (
    <p role="status" className="work-done">
      <RiCheckLine aria-hidden="true" />
      {words}
    </p>
  );
}

/** While a list or a record loads: its shape, never a spinner. */
export function WorkLoading({ list = false }: { list?: boolean }) {
  return list ? (
    <div className="grid gap-3" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="shimmer work-row-loading" />
      ))}
    </div>
  ) : (
    <div className="shimmer work-loading" aria-hidden="true" />
  );
}
