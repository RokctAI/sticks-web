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

// The forms of the work pages: the boxes to fill in, and the steps of a record with what each asks first. An SDK's page says
// which boxes and which steps, and gives the server action that takes them; it answers with a problem to show, or goes on.

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import Link from "next/link";

import { tx } from "@/app/lib/i18n/phrases";

export interface Box {
  key: string;
  label: string;
  kind?: "text" | "long" | "email" | "phone" | "number" | "day" | "time" | "choice" | "photo";
  value?: string;
  hint?: string;
  needed?: boolean;
  /** Two of these after each other share a line. */
  half?: boolean;
  choices?: { value: string; label: string }[];
  /** Names to choose from while typing; another name is fine too. */
  names?: string[];
  min?: string;
  max?: string;
}

export type Values = Record<string, string>;
export type Told = { problem?: string } | undefined;

export interface Step {
  key: string;
  label: string;
  /** A button of its own; the others are a line of words under them. */
  big?: boolean;
  /** What it says before it is done. Without words and boxes it is done at once. */
  words?: string;
  boxes?: Box[];
  go?: string;
}

const LONGEST_PX = 1400;
/** What one press may send to the website, with some room for the other boxes. */
const MOST = 900_000;

/** The photo, small enough to send and still sharp enough to read a slip. */
async function shrunk(file: File): Promise<string> {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, LONGEST_PX / Math.max(picture.width, picture.height));
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) });
  canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const sharp = canvas.toDataURL("image/jpeg", 0.75);
  return sharp.length > MOST ? canvas.toDataURL("image/jpeg", 0.4) : sharp;
}

function Photo({ box }: { box: Box }) {
  const [data, setData] = useState("");
  const [problem, setProblem] = useState("");
  const take = async (file?: File) => {
    if (!file) return;
    try {
      setData(await shrunk(file));
      setProblem("");
    } catch {
      setProblem("That is not a photo we can keep. Take it again.");
    }
  };
  return (
    <div className="work-field work-photo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {data && <img src={data} alt={tx(box.label)} />}
      <label className="hub-btn hub-btn-quiet">
        {tx(data ? "Take it again" : box.label)}
        <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => take(e.target.files?.[0])} />
      </label>
      <input type="hidden" name={box.key} value={data} />
      {problem ? <p role="alert" className="work-problem">{tx(problem)}</p> : box.hint && <small>{tx(box.hint)}</small>}
    </div>
  );
}

const TYPES: Partial<Record<NonNullable<Box["kind"]>, string>> = { email: "email", phone: "tel", day: "date", time: "time" };

function One({ box, id }: { box: Box; id: string }) {
  if (box.kind === "photo") return <Photo box={box} />;
  if (box.kind === "choice") {
    return (
      <fieldset className="work-field">
        <legend className={box.label ? undefined : "sr-only"}>{tx(box.label || "Choose one")}</legend>
        <div className="work-choice">
          {box.choices?.map((c, i) => (
            <label key={c.value}>
              <input type="radio" name={box.key} value={c.value} defaultChecked={box.value ? c.value === box.value : i === 0} />
              <span>{tx(c.label)}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  const shared = { id, name: box.key, defaultValue: box.value, required: box.needed, className: "hub-input", autoComplete: "off" };
  const type = TYPES[box.kind ?? "text"] ?? "text";
  return (
    <div className="work-field">
      <label htmlFor={id}>{tx(box.label)}</label>
      {box.kind === "long" ? (
        <textarea {...shared} maxLength={4000} />
      ) : (
        <input {...shared} type={type} inputMode={box.kind === "number" ? "decimal" : undefined} min={box.min} max={box.max} maxLength={box.kind === "day" || box.kind === "time" ? undefined : 254} list={box.names ? `${id}-names` : undefined} />
      )}
      {box.names && (
        <datalist id={`${id}-names`}>
          {box.names.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      )}
      {box.hint && <small>{tx(box.hint)}</small>}
    </div>
  );
}

function Boxes({ boxes, under }: { boxes: Box[]; under: string }) {
  const out: ReactNode[] = [];
  for (let i = 0; i < boxes.length; i++) {
    const [box, next] = [boxes[i], boxes[i + 1]];
    const one = <One key={box.key} box={box} id={`${under}-${box.key}`} />;
    if (box.half && next?.half) {
      i++;
      out.push(
        <div key={box.key} className="work-pair">
          {one}
          <One box={next} id={`${under}-${next.key}`} />
        </div>,
      );
    } else out.push(one);
  }
  return <>{out}</>;
}

const valuesOf = (form: HTMLFormElement): Values => Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, String(value).trim()]));

function Problem({ words }: { words: string }) {
  return words ? (
    <p role="alert" className="work-problem">
      {tx(words)}
    </p>
  ) : null;
}

/** A new record, or a change to one. */
export function WorkForm({ boxes, go = "Save", leave, action, other }: {
  boxes: Box[];
  go?: string;
  leave: string;
  action: (values: Values) => Promise<Told>;
  /** A second button that sends the same boxes with one more value: "I paid it already". */
  other?: { label: string; key: string };
}) {
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const by = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const values = { ...valuesOf(e.currentTarget), ...(by?.name ? { [by.name]: by.value } : {}) };
    setProblem("");
    start(async () => setProblem((await action(values))?.problem ?? ""));
  };
  return (
    <form onSubmit={submit} onChange={() => setProblem("")} className="work-form">
      <div className="hub-card work-card work-fields">
        <Boxes boxes={boxes} under="new" />
      </div>
      {!busy && <Problem words={problem} />}
      <div className="work-save">
        <button type="submit" disabled={busy} className={`hub-btn${busy ? " is-busy" : ""}`}>
          {tx(go)}
        </button>
        {other && (
          <button type="submit" name={other.key} value="1" disabled={busy} className="hub-btn hub-btn-quiet">
            {tx(other.label)}
          </button>
        )}
        <p className="work-quiet">
          <Link href={leave}>{tx("Leave it")}</Link>
        </p>
      </div>
    </form>
  );
}

/** What can be done with a record. Links the page adds (Make a quote) stand on top. */
export function WorkSteps({ steps, action, children }: { steps: Step[]; action: (step: string, values: Values) => Promise<Told>; children?: ReactNode }) {
  const [open, setOpen] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  if (!steps.length && !children) return null;
  const go = (step: Step, values: Values = {}) => {
    setProblem("");
    start(async () => {
      const told = await action(step.key, values);
      if (told?.problem) setProblem(told.problem);
      else setOpen(null);
    });
  };
  const press = (step: Step) => {
    setProblem("");
    if (step.words || step.boxes) setOpen(open === step.key ? null : step.key);
    else go(step);
  };
  const [big, quiet, now] = [steps.filter((s) => s.big), steps.filter((s) => !s.big), steps.find((s) => s.key === open)];
  return (
    <section className="hub-card work-card" aria-label={tx("What you can do")}>
      {(children || big.length > 0) && (
        <div className="work-steps">
          {children}
          {big.map((s, i) => (
            <button key={s.key} type="button" disabled={busy} aria-expanded={s.words || s.boxes ? open === s.key : undefined} onClick={() => press(s)} className={`hub-btn${i || children ? " hub-btn-quiet" : ""}`}>
              {tx(s.label)}
            </button>
          ))}
        </div>
      )}
      {now && (
        <form
          key={now.key}
          className="work-ask"
          onChange={() => setProblem("")}
          onSubmit={(e) => {
            e.preventDefault();
            go(now, valuesOf(e.currentTarget));
          }}
        >
          {now.words && <p>{tx(now.words)}</p>}
          {now.boxes && <Boxes boxes={now.boxes} under={now.key} />}
          <button type="submit" disabled={busy} className={`hub-btn${busy ? " is-busy" : ""}`}>
            {tx(now.go ?? now.label)}
          </button>
        </form>
      )}
      {!busy && <Problem words={problem} />}
      {quiet.length > 0 && (
        <div className="work-quiet">
          {quiet.map((s) => (
            <button key={s.key} type="button" disabled={busy} onClick={() => press(s)}>
              {tx(s.label)}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
