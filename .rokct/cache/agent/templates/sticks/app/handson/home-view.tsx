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

// The pieces of the signed-in home, in the look Ray saw on 2026-12-24
// ("Renders are fine"): what waits for this person on top, one figure beside
// the other under it, and cards. They draw what they are given; ./page.tsx
// reads it.

import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";

import { tx } from "@/app/lib/i18n/phrases";
import { HeadV2 } from "@/components/custom/landing/stick-v2";
import { StickFigure, type StickLook } from "@/components/custom/landing/sticks-art";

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

/** A Stick's face in a round frame: the same drawing as in the app, seen from the shoulders up. */
export function StickFace({ look, id }: { look: StickLook; id: string }) {
  return (
    <span className={look.v2 ? "stick-face is-v2" : "stick-face"} aria-hidden="true">
      {look.v2 ? <HeadV2 look={look} mood="happy" id={id} /> : <StickFigure look={look} id={id} />}
    </span>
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
      {figures.map(({ label, value, note, href, line, light }) => {
        const inside = (
          <>
            <h2>{label}</h2>
            <b style={{ "--n": Math.max(value.length, 5) } as CSSProperties}>{value}</b>
            <small>{note}</small>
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

/** What waits for this person: the first one large, the others one row each. */
export function WaitingCard({ children }: { children: ReactNode }) {
  return <section className="hub-card waiting">{children}</section>;
}

/** One row of it. `face` is a Stick, or the picture of a page; `children` are the buttons. */
export function WaitingRow({ face, over, title, note, href, large = false, children }: { face: ReactNode; over?: string; title: string; note?: string; href?: string; large?: boolean; children?: ReactNode }) {
  return (
    <article className={large ? "waiting-row is-large" : "waiting-row"}>
      {face}
      <div className="waiting-words">
        {over && <p>{over}</p>}
        <h2>{href ? <Link href={href}>{title}</Link> : title}</h2>
        {note && <p>{note}</p>}
      </div>
      {children && <div className="waiting-do">{children}</div>}
    </article>
  );
}

/** What the home shows while it loads: its shape, never a spinner. */
export const WaitingLoading = () => <div className="shimmer waiting-loading" aria-hidden="true" />;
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

/** Where the rest of the business's work is until it has more web pages. */
export function InTheApp() {
  return (
    <section className="hub-card home-app">
      <p>{tx("Your Sticks and the rest of your work are in the Sticks app.")}</p>
      <div>
        <a href="/download/android" className="hub-btn hub-btn-quiet">
          Android
        </a>
        <a href="/download/windows" className="hub-btn hub-btn-quiet">
          Windows
        </a>
      </div>
    </section>
  );
}
