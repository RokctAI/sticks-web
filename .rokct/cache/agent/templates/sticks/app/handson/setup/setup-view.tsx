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

// "Set up this business" as the Sticks app draws it (agent/dart
// plan_setup_screen.dart; its rules are in presentation/screens/AGENTS.md):
// what may be out of date first, then the ready answers by section, what the
// plan needs, and the rest folded for later. A suggestion always says where it
// comes from and counts as nothing until the owner confirms it (Ray
// 2027-01-02: "suggest answers to others until user confirm them"). New ones
// are looked for when the page opens, after every third answer and on the
// button. One answer is written at a time.

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { RiLightbulbLine, RiTimeLine } from "@remixicon/react";

import { tx } from "@/app/lib/i18n/phrases";

import { confirmAnswers, finishSetup, type Told } from "./actions";
import { canSuggest, partsOf, withSuggestions, wordsOf, type Question, type Setup } from "./questions";
import type { Suggested } from "./setup";

import "./setup.css";

/** So many new answers, and it looks for suggestions again. */
const AGAIN = 3;
/** An answer longer than this shows its first lines. */
const LONG = 220;

const SOURCES: Record<Question["from"], string> = {
  record: "Suggestion, from your business details",
  chat: "Suggestion, from your chats with your Sticks",
  idea: "Suggestion, an idea from your answers",
};
const NO_SUGGESTION = {
  nothing: "Nothing to suggest yet. Answer one or two, then try again.",
  enough: "That's enough suggestions for today.",
  failed: "That didn't go through. Try again.",
};

const fill = (words: string, ...values: (string | number)[]) => values.reduce<string>((out, v, i) => out.replace(`{${"ab"[i]}}`, String(v)), tx(words));

/** The page's own button, small. */
function Press({ label, onPress, busy, off, main }: { label: string; onPress: () => void; busy?: boolean; off: boolean; main?: boolean }) {
  return (
    <button type="button" disabled={off} onClick={onPress} className={`hub-btn is-small${main ? "" : " hub-btn-quiet"}${busy ? " is-busy" : ""}`}>
      {label}
    </button>
  );
}

function Words({ text }: { text: string }) {
  const [all, setAll] = useState(false);
  const long = text.length > LONG;
  return (
    <>
      <p className={long && !all ? "setup-words is-cut" : "setup-words"}>{text}</p>
      {long && (
        <button type="button" className="setup-more" onClick={() => setAll(!all)}>
          {all ? tx("Show less") : tx("Read all of it")}
        </button>
      )}
    </>
  );
}

/** A part that opens at a press, with how much is in it. */
function Fold({ title, said, dot, children }: { title: string; said: string; dot?: boolean; children: ReactNode }) {
  return (
    <details className="hub-card work-card work-open setup-fold">
      <summary>
        <h2>{title}</h2>
        <span className={dot ? "setup-said has-dot" : "setup-said"}>{said}</span>
      </summary>
      <div className="setup-in">{children}</div>
    </details>
  );
}

/** `children` stands under Finish until the plan is there: the other way to answer. */
export function SetupView({ first, children }: { first: Setup; children: ReactNode }) {
  const [setup, setSetup] = useState(first);
  /** What was pressed and isn't through yet: a question's key with what was done to it, or "finish". */
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState<{ at: string; words: string } | null>(null);
  const [writing, setWriting] = useState("");
  const written = useRef("");
  useEffect(() => {
    written.current = writing;
  }, [writing]);
  const [suggesting, setSuggesting] = useState(false);
  const [note, setNote] = useState("");
  /** The Sticks server has no model to ask. */
  const [off, setOff] = useState(false);
  const looked = useRef(-1);
  const looking = useRef(false);
  const top = useRef<HTMLDivElement>(null);

  const parts = partsOf(setup);

  const suggest = async (now: Setup, pressed: boolean) => {
    if (looking.current) return;
    looking.current = true;
    looked.current = partsOf(now).kept.length;
    setSuggesting(true);
    setNote("");
    let none: keyof typeof NO_SUGGESTION | "off" | null = "failed";
    try {
      const res = await fetch("/handson/setup/suggestions", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      const got = res.ok ? ((await res.json()) as Suggested) : null;
      if (got && "setup" in got) {
        setSetup((is) => withSuggestions(is, got.setup, written.current));
        none = got.came ? null : "nothing";
      } else if (got) none = got.none;
    } catch {
      // No way to the server just now: the questions are there without it.
    }
    looking.current = false;
    setSuggesting(false);
    if (none === "off") setOff(true);
    else if (pressed && none) setNote(NO_SUGGESTION[none]); // only a press hears that there was nothing
  };
  const lookAgain = (now: Setup) => {
    if (!off && canSuggest(now) && (looked.current < 0 || partsOf(now).kept.length >= looked.current + AGAIN)) void suggest(now, false);
  };
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    lookAgain(first);
  });

  const act = async (at: string, run: () => Promise<Told>) => {
    if (busy) return;
    setBusy(at);
    setProblem(null);
    const out = await run().catch((): Told => ({ problem: NO_SUGGESTION.failed }));
    setBusy("");
    if ("problem" in out) return setProblem({ at: at.split(" ")[0], words: out.problem });
    setSetup(out.setup);
    setWriting("");
    if (at === "finish") top.current?.scrollIntoView({ block: "center" });
    lookAgain(out.setup);
  };
  const confirm = (q: Question, how: "right" | "out" | "save", answer: string) => void act(`${q.key} ${how}`, () => confirmAnswers({ [q.key]: answer }));
  const confirmAll = (id: string, all: Question[]) => void act(`${id} all`, () => confirmAnswers(Object.fromEntries(all.map((q) => [q.key, wordsOf(q)]))));
  const write = (q: Question) => {
    setProblem(null);
    setWriting(writing === q.key ? "" : q.key);
  };
  const said = (at: string) =>
    problem?.at === at && (
      <p role="alert" className="work-problem">
        {tx(problem.words)}
      </p>
    );

  const form = (q: Question) => {
    const save = (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const typed = String(new FormData(e.currentTarget).get("answer") ?? "").trim();
      if (typed) confirm(q, "save", typed);
      else setProblem({ at: q.key, words: "Write your answer first." });
    };
    return (
      <form onSubmit={save} onChange={() => setProblem(null)} className="setup-form work-field">
        <label htmlFor={`setup-${q.key}`}>{q.question}</label>
        <textarea id={`setup-${q.key}`} name="answer" rows={4} maxLength={8000} defaultValue={wordsOf(q)} autoFocus className="hub-input" />
        {q.example && <small>{fill("For example: {a}", q.example)}</small>}
        {said(q.key)}
        <div className="setup-choice">
          <button type="submit" disabled={!!busy} className={`hub-btn is-small${busy === `${q.key} save` ? " is-busy" : ""}`}>
            {tx("Save")}
          </button>
          <Press label={tx("Cancel")} off={!!busy} onPress={() => write(q)} />
        </div>
      </form>
    );
  };

  /** An answer that waits, ready or suggested, and the three things the owner can do with it. */
  const ready = (q: Question, card: boolean) => (
    <article key={q.key} className={card ? "hub-card work-card setup-answer" : "setup-answer"} aria-label={q.name}>
      {writing === q.key ? (
        form(q)
      ) : (
        <>
          <h3>{q.question}</h3>
          <Words text={wordsOf(q)} />
          {!q.ready && (
            <p className="setup-from">
              <RiLightbulbLine aria-hidden="true" />
              {tx(SOURCES[q.from])}
            </p>
          )}
          {q.lookAgain && (
            <p className="setup-look">
              <RiTimeLine aria-hidden="true" />
              {q.lookAgain}
            </p>
          )}
          {said(q.key)}
          <div className="setup-choice">
            <Press main label={tx("That's right")} off={!!busy} busy={busy === `${q.key} right`} onPress={() => confirm(q, "right", wordsOf(q))} />
            <Press label={tx("Change")} off={!!busy} onPress={() => write(q)} />
            <Press label={tx("Leave out")} off={!!busy} busy={busy === `${q.key} out`} onPress={() => confirm(q, "out", "")} />
          </div>
        </>
      )}
    </article>
  );

  /** Questions by name; a press opens the box under one. */
  const lines = (all: Question[], card: boolean) =>
    all.length > 0 && (
      <ul className={card ? "hub-card work-rows" : "work-rows setup-inside"}>
        {all.map((q) => (
          <li key={q.key}>
            <button type="button" disabled={!!busy} aria-expanded={writing === q.key} className="setup-line" onClick={() => write(q)}>
              <span>
                <b>{q.name}</b>
                <small>{wordsOf(q) || q.question}</small>
              </span>
              <i aria-hidden="true">›</i>
            </button>
            {writing === q.key && form(q)}
          </li>
        ))}
      </ul>
    );

  /** Open questions: each suggestion on its own, one press for several of them, and the rest by name. */
  const open = (all: Question[], id: string, card: boolean) => {
    const suggested = all.filter((q) => q.suggestion);
    return (
      <>
        {suggested.map((q) => ready(q, card))}
        {suggested.length > 1 && (
          <div className="setup-all">
            <Press label={tx("These suggestions are all right")} off={!!busy} busy={busy === `${id} all`} onPress={() => confirmAll(id, suggested)} />
            {said(id)}
          </div>
        )}
        {lines(all.filter((q) => !q.suggestion), card)}
      </>
    );
  };

  const more = parts.old.length > 0 || parts.ready.length > 0;
  return (
    <>
      <div ref={top} className="setup-intro" role="status">
        <p>
          {setup.done
            ? more
              ? tx("Your plan stands. These answers were ready too: what you keep goes into it at once.")
              : tx("Your plan stands. You can change an answer here.")
            : tx("Answer what the plan needs, and confirm or change what stands ready. Your Sticks work from it once you press Finish.")}
        </p>
      </div>
      {parts.old.length > 0 && (
        <section className="setup-part">
          <h2>{tx("Look at these first")}</h2>
          <p className="hub-muted">{tx("They may be out of date.")}</p>
          {parts.old.map((q) => ready(q, true))}
        </section>
      )}
      {parts.ready.length > 0 && (
        <section className="setup-part">
          <h2>{tx("Ready answers")}</h2>
          <p className="hub-muted">{tx("You wrote these down earlier.")}</p>
          {parts.ready.map(({ section, questions }, i) => (
            <Fold key={section} title={section} said={fill("{a} to confirm", questions.length)} dot>
              {questions.map((q) => ready(q, false))}
              {/* Under the answers, so they have been read. */}
              <div className="setup-all">
                <Press label={tx("These are all right")} off={!!busy} busy={busy === `section-${i} all`} onPress={() => confirmAll(`section-${i}`, questions)} />
                {said(`section-${i}`)}
              </div>
            </Fold>
          ))}
        </section>
      )}
      {parts.needed.length > 0 && (
        <section className="setup-part">
          <h2>{tx("Needed for your plan")}</h2>
          <p className="hub-muted">{fill("{a} of {b} answered", parts.all - parts.left, parts.all)}</p>
          {open(parts.needed, "needed", true)}
        </section>
      )}
      {(suggesting || (!off && canSuggest(setup))) && (
        <div className="setup-suggest" aria-busy={suggesting}>
          {suggesting ? (
            <>
              <span className="sr-only" role="status">
                {tx("Looking for answers")}
              </span>
              <i className="shimmer" aria-hidden="true" />
            </>
          ) : (
            <>
              <button type="button" disabled={!!busy} className="hub-btn hub-btn-quiet" onClick={() => void suggest(setup, true)}>
                <RiLightbulbLine aria-hidden="true" />
                {tx("Suggest answers")}
              </button>
              <p className="hub-muted" role="status">
                {tx(note || "From what you confirmed here and what you told your Sticks in this business. Nothing counts until you say so.")}
              </p>
            </>
          )}
        </div>
      )}
      {parts.later.length > 0 && (
        <Fold title={tx("For later")} said={String(parts.later.length)}>
          {open(parts.later, "later", false)}
        </Fold>
      )}
      {parts.kept.length > 0 && (
        <Fold title={setup.done ? tx("In your plan") : tx("Confirmed")} said={String(parts.kept.length)}>
          {lines(parts.kept, false)}
        </Fold>
      )}
      {!setup.done && (
        <>
          <div className="setup-finish">
            <button type="button" disabled={!!busy || parts.left > 0} className={`hub-btn${busy === "finish" ? " is-busy" : ""}`} onClick={() => void act("finish", finishSetup)}>
              {tx("Finish")}
            </button>
            <p className="hub-muted">
              {parts.left === 0
                ? tx("What you confirmed becomes your plan, and your team meetings can start.")
                : parts.left === 1
                  ? tx("1 needed answer is left")
                  : tx("{n} needed answers are left").replace("{n}", String(parts.left))}
            </p>
            {said("finish")}
          </div>
          {children}
        </>
      )}
    </>
  );
}
