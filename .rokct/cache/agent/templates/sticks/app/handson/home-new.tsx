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

// The two moving parts of the home: "New", with everything a person can make
// by hand (Ray 2026-12-23), and the two answers to a question that needs no
// more reading. The pressed answer shimmers until it is sent.

import { useActionState, useEffect, useRef, useState } from "react";
import { RiAddLine } from "@remixicon/react";

import { tx } from "@/app/lib/i18n/phrases";

import { answer, type AnswerState } from "./answer/actions";
import { PanelLink } from "./panel-look";

export function NewButton({ adds }: { adds: { href: string; label: string; note?: string }[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", off);
    document.addEventListener("keydown", off);
    return () => {
      document.removeEventListener("pointerdown", off);
      document.removeEventListener("keydown", off);
    };
  }, [open]);
  if (!adds.length) return null;
  return (
    <div ref={box} className="home-new">
      <button type="button" className="hub-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <RiAddLine aria-hidden="true" />
        {tx("New")}
      </button>
      {open && (
        <div className="home-new-list">
          {adds.map((a) => (
            <PanelLink key={a.href} href={a.href}>
              {tx(a.label)}
              {a.note && <small>{a.note}</small>}
            </PanelLink>
          ))}
        </div>
      )}
    </div>
  );
}

const PROBLEMS = {
  gone: "This question isn't waiting any more. It was answered somewhere else, or the Stick moved on.",
  failed: "Your answer didn't go through. Try again.",
  empty: "Write your answer first.",
};

export function QuickAnswer({ message, options }: { message: string; options: { id: string; label: string; main: boolean }[] }) {
  const [state, send, sending] = useActionState<AnswerState, FormData>(answer.bind(null, message), {});
  const [pressed, setPressed] = useState("");
  return (
    <form action={send} className="quick-answer">
      <input type="hidden" name="from" value="home" />
      {options.map((o) => (
        <button
          key={o.id}
          type="submit"
          name="option"
          value={o.id}
          disabled={sending}
          onClick={() => setPressed(o.id)}
          className={`hub-btn${o.main ? "" : " hub-btn-quiet"}${sending && pressed === o.id ? " is-busy" : ""}`}
        >
          {o.label}
        </button>
      ))}
      {state.problem && !sending && <p role="alert">{tx(PROBLEMS[state.problem])}</p>}
    </form>
  );
}
