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

// One question a Stick asks, in full, with everything the answer decides on:
// what the Stick wrote, the email or bid that would go out, and the answers.

import type { ReactNode } from "react";
import Link from "next/link";
import { RiArrowRightSLine } from "@remixicon/react";

import { tx } from "@/app/lib/i18n/phrases";
import { StickFigure, type StickLook } from "@/components/custom/landing/sticks-art";

import type { AskCard } from "../engine";
import { HomeRows } from "../home-view";

import "./answer.css";

/** Chat marks for bold and headings are left out: the page shows plain words. */
const plain = (text: string) => text.replace(/\*\*|__/g, "").replace(/^#+\s+/gm, "");

const DRAFTS: Record<string, string> = {
  email: "The email",
  message: "The message",
  post: "The post",
  tender: "The bid",
};

function Draft({ draft }: { draft: NonNullable<AskCard["draft"]> }) {
  const rows = [
    [draft.kind === "tender" ? "Portal" : "To", draft.to],
    [draft.kind === "tender" ? "Tender" : "Subject", draft.subject],
    ["Files", draft.files.join(", ")],
  ].filter(([, value]) => value);
  return (
    <section className="ask-draft">
      <h3>{tx(DRAFTS[draft.kind] ?? "What will go out")}</h3>
      {rows.length > 0 && (
        <dl>
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{tx(label)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {draft.body && <p className="ask-words">{draft.body}</p>}
    </section>
  );
}

/** What a Stick knows of a tender or grant it found, in lines, and what it asks. */
export interface AskFind {
  facts: { label: string; value: string }[];
  question: string;
}

export function AskView({ card, look, job, asked, answerBy, find, children }: { card: AskCard; look: StickLook; job: string; asked: string; answerBy?: string; find?: AskFind; children: ReactNode }) {
  return (
    <article className="hub-card ask">
      <header className="ask-who">
        <div className="ask-stick">
          <StickFigure look={look} id="ask" />
        </div>
        <div>
          <p className="ask-name">{card.stick.name}</p>
          <p className="hub-muted">{[job, asked].filter(Boolean).join(", ")}</p>
          {answerBy && <p className="ask-by">{answerBy}</p>}
        </div>
      </header>
      {card.said && <p className="ask-words hub-muted">{plain(card.said)}</p>}
      <h2 className="ask-question">{card.site ? tx("Can I open {site} to read it?").replace("{site}", card.site) : plain(card.full)}</h2>
      {find && find.facts.length > 0 && (
        <dl className="ask-facts">
          {find.facts.map((f) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {card.detail && <p className="ask-words ask-detail">{plain(card.detail)}</p>}
      {card.draft && <Draft draft={card.draft} />}
      {find && <p className="ask-take">{find.question}</p>}
      {children}
    </article>
  );
}

/** Where a question goes that needs a password or a card. */
export function OnlyInTheApp() {
  return (
    <section className="ask-app">
      <p>{tx("This one needs a password or a card, so answer it in the Sticks app.")}</p>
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

/** The other questions, one row each. */
export function AlsoWaiting({ rows }: { rows: { message: string; name: string; question: string }[] }) {
  return (
    <HomeRows title={tx("Also waiting")} note={String(rows.length)}>
      <ul className="hub-card">
        {rows.map((r) => (
          <li key={r.message}>
            <Link href={`/handson/answer?ask=${encodeURIComponent(r.message)}`} className="ask-row">
              <span>
                <b>{r.name}</b>
                {r.question}
              </span>
              <RiArrowRightSLine className="h-5 w-5 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </HomeRows>
  );
}
