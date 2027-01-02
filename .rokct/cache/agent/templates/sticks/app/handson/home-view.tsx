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

// The pieces of the signed-in home, drawn as the Sticks app draws its own home
// (Ray 2027-01-01: "I think it should use design language of sticks app"): a
// card for each Stick, the open one with its whole figure, and the figures in
// one card. Their measures are the app's (agent/dart team_screen.dart,
// widgets.dart); ./home.css names each. They draw what they are given;
// ./page.tsx reads it.

import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { RiArrowUpSLine, RiCheckLine, RiCloseLine, RiErrorWarningLine, RiSmartphoneLine } from "@remixicon/react";

import { tx } from "@/app/lib/i18n/phrases";
import { HeadV2 } from "@/components/custom/landing/stick-v2";
import { StickFigure, type StickLook } from "@/components/custom/landing/sticks-art";

import { PanelLink } from "./panel-look";
import type { StickState } from "./team";

import "./home.css";

/** A page's name with a quiet line under it, and what can be done there at the end. */
export function PageHead({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {note}
      </div>
      {children}
    </header>
  );
}

const accent = (look: StickLook) => ({ "--accent": look.clothes }) as CSSProperties;

/** A Stick's head on a disc in its own colour. At work it has a ring round it; asleep its eyes are closed and a z drifts up. */
export function StickFace({ look, id, state }: { look: StickLook; id: string; state?: StickState }) {
  const asleep = state === "done" || state === "failed" || state === "resting";
  const mood = asleep ? "asleep" : state === "waiting" ? "worried" : "happy";
  return (
    <span className={`stick-face${state === "working" ? " is-live" : ""}${asleep ? " is-asleep" : ""}`} style={accent(look)} aria-hidden="true">
      <span>{look.v2 ? <HeadV2 look={look} mood={mood} id={id} /> : <StickFigure look={look} mood={mood} id={id} crop="head" />}</span>
      {asleep && (
        <>
          <i>z</i>
          <i>z</i>
        </>
      )}
    </span>
  );
}

const WORDS: Record<StickState, () => string> = {
  working: () => tx("Working"),
  waiting: () => tx("Waiting on you"),
  done: () => tx("Done"),
  failed: () => tx("Not finished"),
  resting: () => tx("Resting"),
};

/** How a Stick is doing: its dot, or how its last job ended. */
function StateMark({ state }: { state: StickState }) {
  return (
    <b className={`stick-state is-${state}`}>
      {state === "done" ? <RiCheckLine aria-hidden="true" /> : state === "failed" ? <RiErrorWarningLine aria-hidden="true" /> : <i aria-hidden="true" />}
      {WORDS[state]()}
    </b>
  );
}

export interface ShownStick {
  name: string;
  role: string;
  look: StickLook;
  id: string;
  state: StickState;
  /** Where pressing it goes. */
  opens?: string;
}

const Named = ({ name, opens }: { name: string; opens?: string }) => (opens ? <PanelLink href={opens}>{name}</PanelLink> : name);

/** A Stick's open card: its whole figure, what it is doing or asking, and the answers under it. */
export function StickOpen({ name, role, look, id, state, opens, time, over, title, line, note, href, children }: ShownStick & { time?: string; over?: string; title?: string; line?: string; note?: string; href?: string; children?: ReactNode }) {
  return (
    <article className="hub-card stick-open">
      <div className="stick-figure" style={accent(look)} aria-hidden="true">
        <StickFigure look={look} mood={state === "waiting" ? "worried" : "happy"} id={id} crop="sheet" />
      </div>
      <div className="stick-words">
        <div>
          <p className="stick-name"><Named name={name} opens={opens} /></p>
          <p className="stick-soft">{role}</p>
          <p className="stick-doing">
            <StateMark state={state} />
            {time && <span className="stick-soft">{time}</span>}
          </p>
          {over && <p className="stick-line">{over}</p>}
          {title && <h2>{href ? <Link href={href}>{title}</Link> : title}</h2>}
          {line && <p className="stick-line">{line}</p>}
          {note && <p className="stick-soft">{note}</p>}
        </div>
        {children && <div className="stick-do">{children}</div>}
      </div>
    </article>
  );
}

/** A Stick in one row: its name and job, and what it is doing or finished last. */
export function StickRow({ name, role, look, id, state, opens, line, time, unread }: ShownStick & { line: string; time: string; unread: boolean }) {
  return (
    <article className={`hub-card home-row${state === "working" || state === "waiting" ? "" : " is-resting"}`}>
      <StickFace look={look} id={id} state={state} />
      <div className="stick-words">
        <p className="stick-top">
          <span>
            <b className="stick-name is-whole"><Named name={name} opens={opens} /></b> <span className="stick-soft">{role}</span>
          </span>
          {time && <span className="stick-soft">{time}</span>}
        </p>
        <p className="stick-one">
          <StateMark state={state} /> {line || (state === "resting" && tx("Nothing finished yet"))}
        </p>
      </div>
      {unread && <i className="stick-unread" role="img" aria-label={tx("New message")} />}
    </article>
  );
}

/** One thing that waits, in one row. `face` is a Stick, or the picture of a page; `children` is the button. */
export function WaitingRow({ face, over, title, note, href, children }: { face: ReactNode; over?: string; title: string; note?: string; href?: string; children?: ReactNode }) {
  return (
    <article className="hub-card home-row">
      {face}
      <div className="stick-words">
        {over && <p className="stick-soft">{over}</p>}
        <h2>{href ? <Link href={href}>{title}</Link> : title}</h2>
        {note && <p className="stick-soft">{note}</p>}
      </div>
      {children && <div className="home-row-do">{children}</div>}
    </article>
  );
}

/** A space of the business that folds, with its Sticks under it, as on the app's home. */
export function SpaceFold({ name, sticks, children }: { name: string; sticks: number; children: ReactNode }) {
  return (
    <details className="space-fold" open>
      <summary className="hub-card">
        <b>{name}</b>
        <span className="stick-soft">{sticks === 1 ? tx("1 Stick") : tx("{n} Sticks").replace("{n}", String(sticks))}</span>
        <RiArrowUpSLine aria-hidden="true" />
      </summary>
      <div>{children}</div>
    </details>
  );
}

export interface Figure {
  label: string;
  value: string;
  note: string;
  href?: string;
  /** One point a day or a month, oldest first. */
  line?: number[];
  /** A light instead of a line: go when all is well, alert when somebody has to look. */
  light?: "go" | "alert";
  /** The note is something to look at: an invoice that is late. */
  warn?: boolean;
}

/** A small line: ink on the card, a dot on the newest point. */
function Line({ points }: { points: number[] }) {
  const W = 60, H = 20, top = Math.max(...points), low = Math.min(0, ...points);
  const at = points.map((p, i) => [(i / (points.length - 1)) * W, H - ((p - low) / (top - low || 1)) * H] as const);
  const [x, y] = at[at.length - 1];
  return (
    <svg viewBox={`-3 -4 ${W + 7} ${H + 8}`} className="figure-line" aria-hidden="true">
      <path d={at.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`).join("")} />
      <circle cx={x} cy={y} r="3.2" />
    </svg>
  );
}

/** One card with every figure beside the other. */
export function Figures({ figures }: { figures: Figure[] }) {
  if (!figures.length) return null;
  return (
    <section className="hub-card figures" data-count={figures.length}>
      {figures.map(({ label, value, note, href, line, light, warn }) => {
        const inside = (
          <>
            <h2>{label}</h2>
            <b style={{ "--n": Math.max(value.length, 5) } as CSSProperties}>{value}</b>
            <small className={warn ? "is-warn" : undefined}>{note}</small>
            {line && line.length > 1 ? <Line points={line} /> : light && <i className={`figure-light tone-${light}`} aria-hidden="true" />}
          </>
        );
        return href ? (
          <Link key={label} href={href}>
            {inside}
          </Link>
        ) : (
          <div key={label}>{inside}</div>
        );
      })}
    </section>
  );
}

/** What the home shows while it loads: its shape, never a spinner. */
const Lines = ({ open = false }: { open?: boolean }) => (
  <div className={open ? "hub-card stick-open" : "hub-card home-row"}>
    <i className={open ? "shimmer stick-figure" : "shimmer stick-face"} />
    <div className="home-lines">
      <i className="shimmer" />
      <i className="shimmer" />
    </div>
  </div>
);
export const TeamLoading = () => (
  <div className="home-team" aria-hidden="true">
    <Lines open />
    <Lines />
    <Lines />
    <Lines />
  </div>
);
export const FiguresLoading = () => <div className="shimmer figures-loading" aria-hidden="true" />;

/** A card with a list in it. */
export function HomeRows({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="hub-card home-rows">
      <h2>
        {title} {note && <span className="hub-muted">{note}</span>}
      </h2>
      {children}
    </section>
  );
}

/** One Stick, beside the home: who it is, what it does or did last, and what it asks. `children` are its questions. */
export function StickSide({ name, role, look, id, state, line, time, close, children }: ShownStick & { line: string; time: string; close: string; children?: ReactNode }) {
  return (
    <section className="pane-side stick-side" aria-label={name}>
      <PanelLink href={close} scroll={false} className="stick-side-close" aria-label={tx("Close")}>
        <RiCloseLine aria-hidden="true" />
      </PanelLink>
      <div className="stick-figure" style={accent(look)} aria-hidden="true">
        <StickFigure look={look} mood={state === "waiting" ? "worried" : "happy"} id={id} crop="sheet" />
      </div>
      <div>
        <h2>{name}</h2>
        <p className="stick-soft">{role}</p>
      </div>
      <div className="hub-card stick-last">
        <p className="stick-doing">
          <StateMark state={state} />
          {time && <span className="stick-soft">{time}</span>}
        </p>
        {(line || state === "resting") && <p className="stick-line">{line || tx("Nothing finished yet")}</p>}
      </div>
      {children}
      <InTheApp />
    </section>
  );
}

/** Where a person talks to their Sticks until the website has chats. */
export function InTheApp({ words = "Talk to your Sticks in the Sticks app." }: { words?: string }) {
  return (
    <section className="hub-card home-row home-app">
      <span className="page-face">
        <RiSmartphoneLine aria-hidden="true" />
      </span>
      <p>{tx(words)}</p>
      <div className="home-row-do">
        <a href="/download/android" className="hub-btn hub-btn-quiet is-small">
          Android
        </a>
        <a href="/download/windows" className="hub-btn hub-btn-quiet is-small">
          Windows
        </a>
      </div>
    </section>
  );
}
