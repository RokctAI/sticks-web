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

// Where a person answers a Stick (Ray 2026-12-22, from the home's Answer
// button): the question they opened, else the one that has waited longest, and
// the others under or beside it. An answer goes to the Stick at once and the
// next question opens.

import { Suspense } from "react";
import Link from "next/link";
import { RiArrowLeftLine, RiCheckLine } from "@remixicon/react";

import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";

import { askCards, type AskCard } from "../engine";
import { askedAt, dayMonth, jobOf } from "../home-format";
import { getPanel } from "../person";
import { lookOf } from "../stick-look";
import { AnswerForm } from "./answer-form";
import { AlsoWaiting, AskView, OnlyInTheApp } from "./answer-view";

function optionsOf(card: AskCard) {
  // A website a Stick wants to open: the same three answers as in the app.
  const labels: Record<string, string> = card.site
    ? { always: tx("Allow {site}").replace("{site}", card.site), allow: tx("Just this once"), deny: tx("No") }
    : {};
  const list = card.options.map((o) => ({ id: o.id, label: labels[o.id] ?? o.label }));
  if (card.site) list.sort((a, b) => Object.keys(labels).indexOf(a.id) - Object.keys(labels).indexOf(b.id));
  // "Leave it" is never the marked answer.
  return list.map((o, i) => ({ ...o, main: i === 0 && o.id !== "leave" }));
}

async function Asks({ open, sent }: { open?: string; sent: boolean }) {
  const cards = await askCards();
  if (cards === "unreachable") return <p className="hub-card ask-none">{tx("We couldn't reach your Sticks. Open this page again in a minute.")}</p>;
  const all = cards === "none" ? [] : cards;
  const card = all.find((c) => c.message === open) ?? all[0];
  const locale = currentLocale();
  const when = card && askedAt(card.asked_at, new Date(), locale);
  return (
    <>
      {sent && (
        <p role="status" className="ask-sent">
          <RiCheckLine className="h-5 w-5" />
          {tx("Your answer is sent.")}
        </p>
      )}
      {!card ? (
        <p className="hub-card ask-none">{tx("Nothing is waiting for your answer")}</p>
      ) : (
        <div className={all.length > 1 ? "ask-page has-more" : "ask-page"}>
          <AskView
            key={card.message}
            card={card}
            look={lookOf(card.stick)}
            job={jobOf(card.stick.role)}
            asked={
              when!.day === "today"
                ? tx("asked {time} today").replace("{time}", when!.time)
                : when!.day === "yesterday"
                  ? tx("asked {time} yesterday").replace("{time}", when!.time)
                  : tx("asked {time}").replace("{time}", `${when!.time}, ${when!.day}`)
            }
            answerBy={card.answer_by ? tx("Answer by {day}").replace("{day}", dayMonth(card.answer_by, locale)) : undefined}
          >
            {card.in_app ? <OnlyInTheApp /> : <AnswerForm message={card.message} options={optionsOf(card)} typed={card.typed} />}
          </AskView>
          {all.length > 1 && (
            <AlsoWaiting
              rows={all
                .filter((c) => c !== card)
                .map((c) => ({ message: c.message, name: c.stick.name, question: c.site ? tx("Can I open {site} to read it?").replace("{site}", c.site) : c.question }))}
            />
          )}
        </div>
      )}
    </>
  );
}

export default async function AnswerPage({ searchParams }: { searchParams: Promise<{ ask?: string; sent?: string }> }) {
  await getPanel(); // signed in, or on to the sign-in page
  const { ask, sent } = await searchParams;
  return (
    <div className="home">
      <header>
        <Link href="/handson" className="hub-kicker ask-back">
          <RiArrowLeftLine className="h-5 w-5" />
          {tx("Home")}
        </Link>
        <h1 className="text-3xl md:text-4xl">{tx("Waiting for you")}</h1>
      </header>
      <Suspense key={`${ask}${sent}`} fallback={<div className="shimmer ask-loading" aria-hidden="true" />}>
        <Asks open={ask} sent={sent === "1"} />
      </Suspense>
    </div>
  );
}
