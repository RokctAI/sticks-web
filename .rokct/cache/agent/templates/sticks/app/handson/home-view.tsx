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

// The signed-in home of usesticks.com (Ray 2026-12-22: "Use what you can
// borrow", "Build it"): one large card with the next thing that waits for this
// person, small cards beside it with one figure each, and one list under them.
// It draws what it is given; ./page.tsx reads the figures.

import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { RiAddLine } from "@remixicon/react";

import { tx } from "@/app/lib/i18n/phrases";
import { StickFigure, type StickLook } from "@/components/custom/landing/sticks-art";

import "./home.css";

export interface Figure {
  label: string;
  value: string;
  note: string;
  href?: string;
  /** One point a day or a month, oldest first, with the words for its two ends. */
  line?: { points: number[]; from: string; to: string };
}

/** The card's line: ink on the card, a dot on the newest point. */
function Line({ points, from, to }: NonNullable<Figure["line"]>) {
  const W = 200, H = 44, top = Math.max(...points), low = Math.min(0, ...points);
  const at = points.map((p, i) => [(i / (points.length - 1)) * W, H - ((p - low) / (top - low || 1)) * H] as const);
  const path = at.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const last = at[at.length - 1];
  return (
    <div className="home-line" aria-hidden="true">
      <div className="home-plot">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
          <path d={`${path}L${W} ${H}L0 ${H}Z`} className="home-area" />
          <path d={path} className="home-stroke" />
        </svg>
        <i style={{ top: `${(last[1] / H) * 100}%` }} />
      </div>
      <p>
        <span>{from}</span>
        <span>{to}</span>
      </p>
    </div>
  );
}

export function FigureCard({ label, value, note, href, line }: Figure) {
  const inside = (
    <>
      <h2>{label}</h2>
      <p className="home-value" style={{ "--n": Math.max(value.length, 4) } as CSSProperties}>{value}</p>
      <p className="hub-muted home-note">{note}</p>
      {line && line.points.length > 1 && <Line {...line} />}
    </>
  );
  return href ? (
    <Link href={href} className="hub-card home-figure">
      {inside}
    </Link>
  ) : (
    <div className="hub-card home-figure">{inside}</div>
  );
}

/** A title longer than this is set smaller, so the button stays in sight. */
const LONG_TITLE = 60;

/** The large card: who or what it is about, the words, and the one thing to do. */
export function NowCard({
  who,
  title,
  small,
  facts = [],
  rows = false,
  go,
  more,
  look,
}: {
  who: string;
  title: string;
  /** A quiet line under the title: a tender's number. */
  small?: string;
  /** The facts one under the other at every width, for long ones. */
  rows?: boolean;
  facts?: { label: string; value: string }[];
  go?: { href: string; label: string };
  more?: { href: string; label: string };
  look: StickLook;
}) {
  return (
    <section className={`home-now${title.length > LONG_TITLE ? " is-long" : ""}${rows ? " has-rows" : ""}`}>
      <div className="home-ask">
        <p className="home-who">{who}</p>
        <h2>{title}</h2>
        {small && <p className="home-small">{small}</p>}
      </div>
      {facts.length > 0 && (
        <dl>
          {facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {(go || more) && (
        <p className="home-act">
          {go && (
            <Link href={go.href} className="home-go">
              {go.label}
            </Link>
          )}
          {more && <Link href={more.href}>{more.label}</Link>}
        </p>
      )}
      <StickFigure look={look} id="now" className="home-stick" />
    </section>
  );
}

/** What the top of the home shows while it loads: its shape, never a spinner. */
export const NowLoading = () => <div className="shimmer home-now-loading" aria-hidden="true" />;

export const FiguresLoading = () => (
  <div className="home-figures" aria-hidden="true">
    {[0, 1, 2, 3].map((i) => (
      <div key={i} className="shimmer home-figure-loading" />
    ))}
  </div>
);

/** A list under the cards. */
export function HomeRows({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="home-rows">
      <h2>
        {title} {note && <span className="hub-muted">{note}</span>}
      </h2>
      {children}
    </section>
  );
}

/** The work a person can do here themselves, one press away (Ray 2026-12-23). */
export function DoIt({ adds }: { adds: { href: string; label: string }[] }) {
  return (
    <nav className="home-do" aria-labelledby="home-do">
      <h2 id="home-do">{tx("Do it yourself")}</h2>
      <div>
        {adds.map((a) => (
          <Link key={a.href} href={a.href} className="hub-card">
            <RiAddLine aria-hidden="true" />
            {tx(a.label)}
          </Link>
        ))}
      </div>
    </nav>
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
