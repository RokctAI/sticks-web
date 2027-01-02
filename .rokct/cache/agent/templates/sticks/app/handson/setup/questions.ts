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

// The questions of "Set up this business" and how each stands, as the Sticks
// app has them (agent/dart plan_setup.dart, over this SDK's
// pulsar/cmds_ported.py ready_plan_answers). Pure: tests/setup-page.test.mts.

export type From = "record" | "chat" | "idea";

export interface Question {
  key: string;
  name: string;
  question: string;
  section: string;
  example: string;
  /** The plan can't be finished without it. */
  needed: boolean;
  /** What stands in the plan. */
  answer: string;
  /** What was written down earlier or confirmed and isn't in the plan yet. */
  ready: string;
  /** Why a ready answer may be out of date. */
  lookAgain: string;
  confirmed: boolean;
  /** What is suggested while nobody answered it, and where it comes from. It counts as nothing. */
  suggestion: string;
  from: From;
  /** The Sticks server may suggest something here. */
  maySuggest: boolean;
}

export interface Setup {
  /** The plan stands, so a changed answer goes straight into it. */
  done: boolean;
  questions: Question[];
}

const text = (v: unknown) => (v === null || v === undefined ? "" : String(v)).trim();

/** The server's answer, or null when it isn't one. */
export function setupOf(got: unknown): Setup | null {
  const all = (got as { questions?: unknown } | null)?.questions;
  if (!Array.isArray(all)) return null;
  return {
    done: (got as { done?: unknown }).done === true,
    questions: all.map((q) => {
      const from = text(q.suggestion?.from);
      return {
        key: text(q.key),
        name: text(q.name),
        question: text(q.question),
        section: text(q.section),
        example: text(q.example),
        needed: q.required === true,
        answer: text(q.answer),
        ready: text(q.ready?.answer),
        lookAgain: text(q.ready?.look_again),
        confirmed: q.ready?.confirmed === true,
        suggestion: text(q.suggestion?.answer),
        from: from === "record" || from === "chat" ? from : "idea",
        maySuggest: !!text(q.may_suggest),
      };
    }),
  };
}

/** The owner's word on it is still missing. */
export const waits = (q: Question) => !!q.ready && !q.confirmed;
export const answered = (q: Question) => !waits(q) && (!!q.answer || q.confirmed);
/** As it stands on the page. */
export const wordsOf = (q: Question) => q.ready || q.answer || q.suggestion;

export interface Parts {
  /** Ready answers that may be out of date, each on its own. */
  old: Question[];
  /** The other ready answers, by section. */
  ready: { section: string; questions: Question[] }[];
  /** Still open: what the plan needs, and what can wait; those with a suggestion first. */
  needed: Question[];
  later: Question[];
  kept: Question[];
  /** What the plan needs in all, and how much of it has no answer yet. */
  all: number;
  left: number;
}

export function partsOf({ questions }: Setup): Parts {
  const ready = questions.filter((q) => waits(q) && !q.lookAgain);
  const open = (needed: boolean) => {
    const found = questions.filter((q) => q.needed === needed && !waits(q) && !answered(q));
    return [...found.filter((q) => q.suggestion), ...found.filter((q) => !q.suggestion)];
  };
  return {
    old: questions.filter((q) => waits(q) && q.lookAgain),
    ready: [...new Set(ready.map((q) => q.section))].map((section) => ({ section, questions: ready.filter((q) => q.section === section) })),
    needed: open(true),
    later: open(false),
    kept: questions.filter(answered),
    all: questions.filter((q) => q.needed).length,
    left: questions.filter((q) => q.needed && !answered(q)).length,
  };
}

export const canSuggest = ({ questions }: Setup) => questions.some((q) => q.maySuggest);

/** Suggestions that came in while the owner went on: each goes to its question only while that is still open and has none, and never to the one being written. */
export function withSuggestions(now: Setup, got: Setup, writing = ""): Setup {
  const came = new Map(got.questions.filter((q) => q.suggestion).map((q) => [q.key, q]));
  return {
    ...now,
    questions: now.questions.map((q) => {
      const one = came.get(q.key);
      return one && q.key !== writing && q.maySuggest && !wordsOf(q) ? { ...q, suggestion: one.suggestion, from: one.from } : q;
    }),
  };
}

/** How it stands, for the menu and the home: from the server's short answer. */
export interface SetupWaits {
  done: boolean;
  toConfirm: number;
  stillNeeded: number;
  open: number;
}

export function waitsOf(got: unknown): SetupWaits | null {
  const m = got as { done?: unknown; to_confirm?: unknown; still_needed?: unknown; open?: unknown } | null;
  if (typeof m?.done !== "boolean" || typeof m.to_confirm !== "number" || !Array.isArray(m.still_needed)) return null;
  return { done: m.done, toConfirm: m.to_confirm, stillNeeded: m.still_needed.length, open: typeof m.open === "number" ? m.open : 0 };
}

/** The menu has the page until every question has an answer. */
export const inMenu = (w: SetupWaits | null) => !!w && (!w.done || w.toConfirm > 0 || w.open > 0);
/** The home names it while the plan waits for it, or an answer waits to be confirmed. */
export const onHome = (w: SetupWaits | null) => !!w && (!w.done || w.toConfirm > 0);
