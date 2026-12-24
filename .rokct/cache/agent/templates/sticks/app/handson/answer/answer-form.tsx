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

// The answers to a Stick's question: one button per option, in the Stick's
// order with the first one marked, and a box for the person's own words where
// the question takes them. The pressed button shimmers until it is sent.

import { useActionState, useState } from "react";

import { tx } from "@/app/lib/i18n/phrases";

import { answer, type AnswerState } from "./actions";

const PROBLEMS = {
  gone: "This question isn't waiting any more. It was answered somewhere else, or the Stick moved on.",
  failed: "Your answer didn't go through. Try again.",
  empty: "Write your answer first.",
};

export function AnswerForm({ message, options, typed }: { message: string; options: { id: string; label: string; main: boolean }[]; typed: boolean }) {
  const [state, send, sending] = useActionState<AnswerState, FormData>(answer.bind(null, message), {});
  const [pressed, setPressed] = useState("");
  return (
    <form action={send} className="ask-answers">
      {options.map((o) => (
        <button
          key={o.id}
          type="submit"
          name="option"
          value={o.id}
          disabled={sending}
          onClick={() => setPressed(o.id)}
          formNoValidate
          className={`ask-option${o.main ? " is-main" : ""}${sending && pressed === o.id ? " is-sending" : ""}`}
        >
          {o.label}
        </button>
      ))}
      {typed && (
        <div className="ask-own">
          <label htmlFor="ask-text">{tx(options.length ? "Or answer in your own words" : "Your answer")}</label>
          <textarea id="ask-text" name="text" rows={3} maxLength={4000} defaultValue={state.words} />
          <button type="submit" disabled={sending} onClick={() => setPressed("")} className={`ask-option${options.length ? "" : " is-main"}${sending && !pressed ? " is-sending" : ""}`}>
            {tx("Send")}
          </button>
        </div>
      )}
      {state.problem && !sending && (
        <p role="alert" className="ask-problem">
          {tx(PROBLEMS[state.problem])}
        </p>
      )}
    </form>
  );
}
