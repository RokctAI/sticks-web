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

// The moving parts of the tasks page: adding one, ticking one off, changing
// or removing one.

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { RiCheckLine } from "@remixicon/react";

import { tx } from "@/app/lib/i18n/phrases";

import { add, change, remove, tick, type TaskState } from "./actions";

const Problem = ({ words }: { words?: string }) =>
  words ? (
    <p role="alert" className="work-problem">
      {tx(words)}
    </p>
  ) : null;

export function AddTask() {
  const [state, send, busy] = useActionState<TaskState, FormData>(add, {});
  const form = useRef<HTMLFormElement>(null);
  const title = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!state.added) return;
    form.current?.reset();
    title.current?.focus();
  }, [state.added]);
  return (
    <form ref={form} action={send} className="hub-card work-card task-add">
      <div className="work-field">
        <label htmlFor="new-task">{tx("What has to be done?")}</label>
        <input ref={title} id="new-task" name="title" required maxLength={140} autoComplete="off" className="hub-input" />
      </div>
      <div className="work-field">
        <label htmlFor="new-due">{tx("By (you can leave it empty)")}</label>
        <input id="new-due" name="due" type="date" className="hub-input" />
      </div>
      <button type="submit" disabled={busy} className={`hub-btn${busy ? " is-busy" : ""}`}>
        {tx("Add task")}
      </button>
      <Problem words={busy ? undefined : state.problem} />
    </form>
  );
}

export interface TaskLine {
  id: string;
  title: string;
  due: string;
  late: boolean;
  done: boolean;
}

/** locked: a business whose plan isn't paid only reads. */
export function TaskRow({ task, locked = false }: { task: TaskLine; locked?: boolean }) {
  const [busy, start] = useTransition();
  const [problem, setProblem] = useState<string>();
  // the tick shows at once and goes back when the server refuses it
  const [pressed, setPressed] = useState<boolean | null>(null);
  const done = busy && pressed != null ? pressed : task.done;
  return (
    <li className={done ? "is-done" : undefined}>
      <div className="task-row">
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={tx("Done: {task}").replace("{task}", task.title)}
          disabled={busy || locked}
          onClick={() => {
            setPressed(!task.done);
            setProblem(undefined);
            start(async () => setProblem((await tick(task.id, !task.done)).problem));
          }}
        >
          {done && <RiCheckLine aria-hidden="true" />}
        </button>
        <Link href={`/handson/tasks/${encodeURIComponent(task.id)}`}>
          <b>{task.title}</b>
          {task.due && <small className={task.late ? "tone-alert tone-text" : undefined}>{task.due}</small>}
        </Link>
      </div>
      <Problem words={problem} />
    </li>
  );
}

export function TaskForm({ task }: { task: { id: string; title: string; note: string; due: string; priority: string } }) {
  const [state, send, busy] = useActionState<TaskState, FormData>(change.bind(null, task.id), {});
  const [sure, setSure] = useState(false);
  const [removing, start] = useTransition();
  const [problem, setProblem] = useState<string>();
  return (
    <form action={send} className="work-form">
      <div className="hub-card work-card work-fields">
        <div className="work-field">
          <label htmlFor="title">{tx("What has to be done?")}</label>
          <input id="title" name="title" required maxLength={140} defaultValue={task.title} className="hub-input" />
        </div>
        <div className="work-field">
          <label htmlFor="due">{tx("By")}</label>
          <input id="due" name="due" type="date" defaultValue={task.due} className="hub-input" />
        </div>
        <fieldset className="work-field">
          <legend>{tx("How important")}</legend>
          <div className="work-choice">
            {[
              ["Low", "Can wait"],
              ["Medium", "Normal"],
              ["High", "Important"],
            ].map(([value, label]) => (
              <label key={value}>
                <input type="radio" name="priority" value={value} defaultChecked={task.priority === value} />
                <span>{tx(label)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="work-field">
          <label htmlFor="note">{tx("Notes")}</label>
          <textarea id="note" name="note" maxLength={4000} defaultValue={task.note} className="hub-input" />
        </div>
      </div>
      <Problem words={busy || removing ? undefined : (state.problem ?? problem)} />
      <div className="work-save">
        <button type="submit" disabled={busy || removing} className={`hub-btn${busy ? " is-busy" : ""}`}>
          {tx("Save")}
        </button>
        <p className="work-quiet">
          <Link href="/handson/tasks">{tx("Leave it")}</Link>
          <button
            type="button"
            disabled={busy || removing}
            className={removing ? "is-busy" : undefined}
            onClick={() => (sure ? start(async () => setProblem((await remove(task.id)).problem)) : setSure(true))}
          >
            {tx(sure ? "Yes, remove it for good" : "Remove")}
          </button>
        </p>
      </div>
    </form>
  );
}
