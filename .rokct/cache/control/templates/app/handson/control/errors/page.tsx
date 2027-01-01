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

// The hub's Errors page (Ray 2026-11-22: hub only, error rows name our files),
// in the look Ray saw on 2026-12-24 ("Renders are fine"): one row per bug
// across all businesses in plain words, and beside the list the one that is
// open, with how it got there. On a phone it comes up from the foot. The next
// one opens in the same place, so nothing on the page moves.
// Server half: app/actions/handson/control/errors/errors.ts.

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { RiArrowRightSLine, RiCloseLine, RiSearchLine } from "@remixicon/react";

import { getErrorBoard, markErrorSeen } from "@/app/actions/handson/control/errors/errors";
import { PageHead } from "@/app/handson/home-view";
import { TabName } from "@/app/handson/work/parts";
import { tx } from "@/app/lib/i18n/phrases";
import type { ErrorBoard, ErrorBug } from "@/app/services/control/errors";
import { storedMoment } from "@/app/lib/stored-time";

import "@/app/handson/work/work.css";
import "../board.css";
import { errorWords, fileOf, kindOf, saidOf } from "./error-words";

const REFRESH_MS = 60_000;

const say = (words: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((all, [name, value]) => all.replace(`{${name}}`, String(value)), tx(words));

function ago(when: string): string {
  const t = storedMoment(when).getTime();
  if (Number.isNaN(t)) return when;
  const mins = Math.max(0, Math.round((Date.now() - t) / 60_000));
  if (mins < 60) return say("{n} min ago", { n: mins });
  const hours = Math.round(mins / 60);
  if (hours < 48) return say("{n} h ago", { n: hours });
  return say("{n} days ago", { n: Math.round(hours / 24) });
}

const titleOf = (bug: ErrorBug) => {
  const { part, what } = errorWords(bug);
  return `${tx(part)}: ${tx(what)}`;
};

type Show = "all" | "new" | "seen";
const FITS: Record<Show, (b: ErrorBug) => boolean> = { all: () => true, new: (b) => !b.seen, seen: (b) => b.seen };

function Details({ bug, total, close, next, onSeen }: { bug: ErrorBug; total: number | null; close: () => void; next?: () => void; onSeen: () => void }) {
  const said = saidOf(bug.error);
  const facts: [string, string][] = [
    ["Happened", say(bug.times === 1 ? "once, {when}" : "{n} times, last {when}", { n: bug.times, when: ago(bug.last_seen) })],
    ["Businesses", say(total ? "{a} of {b}, shown by ID only" : "{a}, shown by ID only", { a: bug.tenants, b: total ?? "" })],
    ["Version", `${bug.version ?? "?"}${bug.commit ? ` (${bug.commit.slice(0, 7)})` : ""}`],
    ...(bug.request_id ? [["Request", bug.request_id] as [string, string]] : []),
    ...(bug.path ? [["Path", bug.path] as [string, string]] : []),
    ...(bug.reference ? [[bug.reference[0], bug.reference[1]] as [string, string]] : []),
  ];
  return (
    <>
      <header>
        <div>
          <h2>{titleOf(bug)}</h2>
          <p className="hub-muted">{said ? `${kindOf(bug.error)}: ${said}` : kindOf(bug.error)}</p>
        </div>
        <button type="button" className="board-close" aria-label={tx("Close")} onClick={close}>
          <RiCloseLine aria-hidden="true" />
        </button>
      </header>
      <div className="board-scroll">
        <dl>
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{tx(label)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <h3>{tx("How it got there")}</h3>
        <ol>
          {(bug.frames.length ? bug.frames.map((f) => [f.file, f.function, f.line] as const) : [bug.where.split(":")]).map(([file, fn, line], i) => (
            <li key={i}>
              <b>{file}</b>
              <span>{[fn, line && say("line {n}", { n: line })].filter(Boolean).join(", ")}</span>
            </li>
          ))}
        </ol>
      </div>
      <footer>
        {bug.seen ? (
          <span className="hub-muted">{tx("You have seen this one.")}</span>
        ) : (
          <button type="button" className="hub-btn" onClick={onSeen}>
            {tx("Mark as seen")}
          </button>
        )}
        {next && (
          <button type="button" className="board-next" onClick={next}>
            {tx("Next error")}
            <RiArrowRightSLine aria-hidden="true" />
          </button>
        )}
      </footer>
    </>
  );
}

/** The last answer: opened again, the page shows it at once while the newest is on its way. */
let kept: ErrorBoard | null = null;

export default function ErrorBoardPage() {
  const router = useRouter();
  const [data, setData] = useState<ErrorBoard | null>(kept);
  const [error, setError] = useState<string | null>(null);
  const [show, setShow] = useState<Show>("all");
  const [words, setWords] = useState("");
  // The one that was pressed. Beside the list the first one stands open until then; on a phone nothing covers the list.
  const [picked, setPicked] = useState<string | null>(null);

  const load = useCallback(async () => {
    const out = await getErrorBoard();
    if (out.error && kept) return setError(out.error); // the last answer stays
    setData((kept = out.data));
    setError(out.error ?? null);
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    if (!picked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPicked(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [picked]);

  const mark = (rows: ErrorBug[], fingerprint: string, seen: boolean) => rows.map((r) => (r.fingerprint === fingerprint ? { ...r, seen } : r));
  const onSeen = async (b: ErrorBug) => {
    // It reads as seen at once, and goes back when the server refuses it.
    const say = (seen: boolean) => setData((d) => d && (kept = { ...d, rows: mark(d.rows, b.fingerprint, seen) }));
    say(true);
    const out = await markErrorSeen(b.fingerprint);
    setError(out.success ? null : (out.error ?? null));
    if (!out.success) return say(false);
    router.refresh(); // the number in the menu
  };

  const all = data?.rows ?? [];
  const typed = words.trim().toLowerCase();
  const rows = all.filter((b) => (FITS[show](b) || b.fingerprint === picked) && (!typed || `${titleOf(b)} ${b.error} ${b.where} ${b.request_id ?? ""}`.toLowerCase().includes(typed)));
  const at = Math.max(rows.findIndex((b) => b.fingerprint === picked), 0);
  const open = rows[at];
  const next = rows[at + 1];

  const note = data && [
    say(data.tenants_total != null ? "{n} in the last 24 hours, at {a} of {b} businesses." : "{n} in the last 24 hours, at {a} businesses.", { n: data.errors_24h, a: data.tenants_affected, b: data.tenants_total ?? "" }),
    data.tenants_down ? say("Down now: {n}.", { n: data.tenants_down }) : data.tenants_down === 0 && tx("No business is down."),
  ].filter(Boolean).join(" ");

  return (
    <div className="board">
      <PageHead title={tx("Errors")} note={<p className="hub-muted">{note ?? <span className="shimmer page-note-loading" />}</p>} />
      <div className="work-find">
        <div className="work-tabs">
          {([["all", "All"], ["new", "New"], ["seen", "Seen"]] as const).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={show === key} onClick={() => { setShow(key); setPicked(null); }}>
              <TabName show={key} label={label} count={data ? all.filter(FITS[key]).length : 0} />
            </button>
          ))}
        </div>
        <div className="work-search">
          <RiSearchLine aria-hidden="true" />
          <input type="search" className="hub-input" value={words} onChange={(e) => setWords(e.target.value)} placeholder={tx("Search errors")} aria-label={tx("Search errors")} />
        </div>
      </div>
      {error && <p className="hub-error" role="alert">{tx(error)}</p>}
      {!data ? (
        <div className="shimmer board-loading" role="status" aria-busy="true" />
      ) : !rows.length ? (
        <p className="hub-card board-none">{tx(all.length ? "Nothing here fits that." : "No errors. All quiet.")}</p>
      ) : (
        <div className="board-two">
          <div className="hub-card board-list">
            <div className="board-names" aria-hidden="true">
              <span>{tx("What went wrong")}</span>
              <span>{tx("Times")}</span>
              <span>{tx("Businesses")}</span>
              <span>{tx("Last seen")}</span>
            </div>
            <ul>
              {rows.map((b) => (
                <li key={b.fingerprint}>
                  <button type="button" aria-expanded={b === open} className={b === open ? "is-open" : undefined} onClick={() => setPicked(b.fingerprint)}>
                    {!b.seen && <i title={tx("New")} />}
                    <b>{titleOf(b)}</b>
                    <small>{say("{kind} in {file}", { kind: kindOf(b.error), file: fileOf(b.where) })}</small>
                    <span>
                      {b.times}
                      <em> {tx(b.times === 1 ? "time" : "times")}</em>
                    </span>
                    <span>{b.tenants}</span>
                    <span>{ago(b.last_seen)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          {picked && <div className="board-veil" onClick={() => setPicked(null)} />}
          <aside className={picked ? "hub-card pane-side board-side is-picked" : "hub-card pane-side board-side"} aria-label={tx("The open error")}>
            <Details key={open.fingerprint} bug={open} total={data.tenants_total} close={() => setPicked(null)} next={next && (() => setPicked(next.fingerprint))} onSeen={() => onSeen(open)} />
          </aside>
        </div>
      )}
    </div>
  );
}
