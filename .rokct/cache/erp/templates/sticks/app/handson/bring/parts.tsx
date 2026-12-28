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

// Handing a file in, and what a person does with its lines and columns before they say yes.

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { tx } from "@/app/lib/i18n/phrases";

import { StateTag, type State } from "../work/parts";
import { handIn, ourSheet, pick, setColumn } from "./actions";
import { MOST_BYTES, type Brought, type Line, type Move } from "./lists";

const base64 = (file: File): Promise<string> =>
  new Promise((done, failed) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => failed(reader.error);
    reader.readAsDataURL(file);
  });

function Problem({ words }: { words: string }) {
  return words ? (
    <p role="alert" className="work-problem">
      {tx(words)}
    </p>
  ) : null;
}

export function HandIn({ kinds }: { kinds: Move["kinds"] }) {
  const [kind, setKind] = useState(kinds[0]?.kind ?? "");
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const box = useRef<HTMLInputElement>(null);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const file = box.current?.files?.[0];
    if (!file) return setProblem("Pick the file first.");
    if (file.size > MOST_BYTES) return setProblem("This file is too big for the website. Save it as a CSV, or hand it in with the Sticks app.");
    setProblem("");
    start(async () => {
      const read = await base64(file).catch(() => null);
      if (read === null) return setProblem("That file couldn't be opened. Try another one.");
      setProblem((await handIn(kind, file.name, read))?.problem ?? "");
    });
  };
  const sheet = () => {
    setProblem("");
    start(async () => {
      const out = await ourSheet(kind);
      if (!out.data || !out.file) return setProblem(out.problem ?? "This didn't go through. Try again.");
      const link = document.createElement("a");
      link.href = `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${out.data}`;
      link.download = out.file;
      link.click();
    });
  };
  return (
    <form onSubmit={submit} className="hub-card work-card work-fields" noValidate>
      <fieldset className="work-field">
        <legend>{tx("What is in the file?")}</legend>
        <div className="work-choice">
          {kinds.map((k) => (
            <label key={k.kind}>
              <input type="radio" name="kind" value={k.kind} checked={k.kind === kind} onChange={() => setKind(k.kind)} />
              <span>{tx(k.title)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="work-field work-photo">
        <label className="hub-btn hub-btn-quiet">
          {name || tx("Pick the file")}
          <input
            ref={box}
            type="file"
            accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="sr-only"
            onChange={(e) => {
              setProblem("");
              setName(e.target.files?.[0]?.name ?? "");
            }}
          />
        </label>
        <small>{tx("Save this list in your old system as an Excel or CSV file. Nothing is added until you've looked it over and said yes.")}</small>
      </div>
      {!busy && <Problem words={problem} />}
      <button type="submit" disabled={busy} className={`hub-btn${busy ? " is-busy" : ""}`}>
        {tx("Look it over")}
      </button>
      <div className="work-quiet">
        <button type="button" disabled={busy} onClick={sheet}>
          {tx("No system before? Get our empty sheet")}
        </button>
      </div>
    </form>
  );
}

const STATES: Partial<Record<Line["state"], State>> = {
  double: { label: "You may have it", tone: "wait" },
  wrong: { label: "Can't be read", tone: "alert" },
  total: { label: "A total", tone: "" },
};

/** The lines of the file, each with its tick. */
export function Lines({ name, rows }: { name: string; rows: Line[] }) {
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const tick = (r: Line) => {
    setProblem("");
    start(async () => {
      const told = await pick(name, r.line, !r.bring);
      if (told?.problem) return setProblem(told.problem);
      router.refresh();
    });
  };
  return (
    <>
      <Problem words={problem} />
      <ul className={`hub-card work-rows${busy ? " is-busy" : ""}`}>
        {rows.map((r) => (
          <li key={r.line}>
            <label className="work-row work-tick">
              <input type="checkbox" checked={r.bring} disabled={!r.can || busy} onChange={() => tick(r)} />
              <b>{r.title || tx("Line {number}").replace("{number}", String(r.line))}</b>
              <small>{[r.note, r.twin && tx("Looks like {name}").replace("{name}", r.twin), ...r.said].filter(Boolean).join(" · ")}</small>
              <span>{STATES[r.state] && <StateTag {...STATES[r.state]!} />}</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Which column of the file is what. */
export function Columns({ name, columns, heads, only }: { name: string; columns: NonNullable<Brought["columns"]>; heads: NonNullable<Brought["heads"]>; only?: boolean }) {
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const set = (field: string, value: string) => {
    setProblem("");
    start(async () => {
      const told = await setColumn(name, field, value === "" ? null : Number(value));
      if (told?.problem) return setProblem(told.problem);
      router.refresh();
    });
  };
  return (
    <div className={`work-fields${busy ? " is-busy" : ""}`}>
      {columns
        .filter((c) => !only || (c.needed && c.column === null))
        .map((c) => (
          <div key={`${c.field}|${c.column}`} className="work-field">
            <label htmlFor={`column-${c.field}`}>{tx(c.label)}</label>
            <select id={`column-${c.field}`} className="hub-input" defaultValue={c.column ?? ""} disabled={busy} onChange={(e) => set(c.field, e.target.value)}>
              {(!c.needed || c.column === null) && <option value="">{tx(c.needed ? "Choose one" : "Not in this file")}</option>}
              {heads.map((h) => (
                <option key={h.column} value={h.column}>
                  {h.sample ? `${h.head} (${h.sample})` : h.head}
                </option>
              ))}
            </select>
          </div>
        ))}
      <Problem words={problem} />
    </div>
  );
}

/** Looks again every two seconds while the records are being made. */
export function Again() {
  const router = useRouter();
  useEffect(() => {
    const every = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(every);
  }, [router]);
  return null;
}
