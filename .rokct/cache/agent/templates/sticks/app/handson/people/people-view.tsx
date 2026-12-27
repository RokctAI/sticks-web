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

// The People page's lists, "Add a person" and taking somebody off. One thing
// is open at a time, and what the server says no with stands beside it.

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { RiMailSendLine, RiUserAddLine } from "@remixicon/react";

import { tx } from "@/app/lib/i18n/phrases";

import { WorkDone, WorkHead } from "../work/parts";
import { invitePerson, takeBackInvite, takeOffPerson } from "./actions";
import type { People, Person } from "./people";
import { firstName, inARow, initials, put } from "./words";

import "./people.css";

const Disc = ({ children }: { children: ReactNode }) => (
  <span className="people-disc" aria-hidden="true">
    {children}
  </span>
);

export function PeopleView({ business, can_add, people, invited }: People) {
  const [open, setOpen] = useState(""); // "add", or the person being taken off
  const [done, setDone] = useState("");
  const [problem, setProblem] = useState<{ at: string; words: string } | null>(null);
  const [busy, start] = useTransition();

  const show = (what: string) => {
    setOpen(what);
    setProblem(null);
  };
  const act = (at: string, run: () => Promise<{ problem?: string }>, words: string) => {
    setProblem(null);
    setDone("");
    start(async () => {
      const out = await run();
      if (out.problem) return setProblem({ at, words: out.problem });
      setOpen("");
      setDone(words);
    });
  };
  const said = (at: string) =>
    problem?.at === at &&
    !busy && (
      <p role="alert" className="work-problem">
        {tx(problem.words)}
      </p>
    );

  const works = (p: Person) => {
    if (p.owner) return tx(p.you ? "You, the owner" : "The owner");
    if (p.platform) return tx("From Sticks Platforms");
    if (!p.sticks) return "";
    return p.sticks.length ? put(tx("Works with {names}"), { names: inARow(p.sticks, tx("{a} and {b}")) }) : tx("No Stick yet");
  };

  const add = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!email) return setProblem({ at: "add", words: "Type their email first." });
    act("add", () => invitePerson(email), put(tx("The link is on its way to {email}."), { email }));
  };

  const off = (p: Person) => {
    const first = firstName(p.full_name);
    const sticks = p.sticks ?? [];
    const names = inARow(sticks, tx("{a} and {b}"));
    return (
      <div className="people-off">
        <h2>{put(tx("Take {name} off {business}?"), { name: p.full_name, business })}</h2>
        <p>
          {[
            put(tx("{name} is signed out at once and can't sign in to {business} any more."), { name: first, business }),
            ...(names ? [put(tx(sticks.length === 1 ? "{names} stops working with them." : "{names} stop working with them."), { names })] : []),
            tx("Everything they did stays."),
          ].join(" ")}
        </p>
        {said(p.user)}
        <div className="people-choice">
          <button
            type="button"
            disabled={busy}
            className={`hub-btn people-red${busy ? " is-busy" : ""}`}
            onClick={() => act(p.user, () => takeOffPerson(p.user), put(tx("{name} can no longer sign in to {business}."), { name: first, business }))}
          >
            {put(tx("Take {name} off"), { name: first })}
          </button>
          <button type="button" disabled={busy} className="hub-btn hub-btn-quiet" onClick={() => show("")}>
            {put(tx("Keep {name}"), { name: first })}
          </button>
        </div>
      </div>
    );
  };

  const row = (p: Person) => (
    <>
      <Disc>{initials(p.full_name)}</Disc>
      <span className="people-who">
        <b>{p.full_name}</b>
        {works(p) && <small>{works(p)}</small>}
      </span>
    </>
  );

  return (
    <>
      <WorkHead title={tx("People")}>
        {can_add && (
          <button type="button" disabled={busy} aria-expanded={open === "add"} className="hub-btn" onClick={() => show("add")}>
            <RiUserAddLine aria-hidden="true" />
            {tx("Add a person")}
          </button>
        )}
      </WorkHead>
      <p className="hub-muted people-sub">{put(tx("Who can sign in to {business}"), { business })}</p>
      {done && !busy && <WorkDone words={done} />}
      {can_add && open === "add" && (
        <form onSubmit={add} onChange={() => setProblem(null)} className="hub-card work-card people-new" noValidate>
          <h2>{put(tx("Add a person to {business}"), { business })}</h2>
          <p>{tx("We email them a link to choose a password. It works once and stops after 7 days. To give them a Stick, open the Stick in the Sticks app and tap Works with.")}</p>
          <div className="work-field">
            <label htmlFor="person-email">{tx("Their email")}</label>
            <input id="person-email" name="email" type="email" maxLength={200} autoComplete="off" autoFocus className="hub-input" />
          </div>
          {said("add")}
          <div className="people-choice">
            <button type="submit" disabled={busy} className={`hub-btn${busy ? " is-busy" : ""}`}>
              {tx("Send the link")}
            </button>
            <button type="button" disabled={busy} className="hub-btn hub-btn-quiet" onClick={() => show("")}>
              {tx("Cancel")}
            </button>
          </div>
        </form>
      )}
      <ul className="hub-card work-rows">
        {people.map((p) => (
          <li key={p.user}>
            {p.can_take_off ? (
              <button type="button" disabled={busy} aria-expanded={open === p.user} className="people-row" onClick={() => show(open === p.user ? "" : p.user)}>
                {row(p)}
                <span className="people-arrow" aria-hidden="true">
                  ›
                </span>
              </button>
            ) : (
              <div className="people-row">{row(p)}</div>
            )}
            {open === p.user && off(p)}
          </li>
        ))}
      </ul>
      {invited.length > 0 && (
        <section className="people-invited">
          <h2>{tx("Invited")}</h2>
          <ul className="hub-card work-rows">
            {invited.map(({ email, until }) => (
              <li key={email}>
                <div className="people-row">
                  <Disc>
                    <RiMailSendLine />
                  </Disc>
                  <span className="people-who">
                    <b>{email}</b>
                    <small>{put(tx("Hasn't answered. The link stops on {day}."), { day: until })}</small>
                    {said(email)}
                  </span>
                  <button type="button" disabled={busy} className="hub-btn hub-btn-quiet people-pill" onClick={() => act(email, () => takeBackInvite(email), put(tx("The link to {email} no longer works."), { email }))}>
                    {tx("Take back")}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
