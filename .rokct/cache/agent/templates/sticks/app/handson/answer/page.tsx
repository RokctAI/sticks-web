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
import { redirect } from "next/navigation";
import { RiCheckLine } from "@remixicon/react";

import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";

import { askCards, type AskCard } from "../engine";
import { findOf } from "../finds";
import { askedAt, dayInYear, dayMonth, jobOf, plainDays } from "../home-format";
import { getPanel } from "../person";
import { getUnpaid } from "../unpaid";
import { lookOf } from "../stick-look";
import { WorkHead } from "../work/parts";
import { AnswerForm } from "./answer-form";
import { optionsOf } from "./options";
import type { Find } from "../tender-find";
import { plainCase } from "../tender-words";
import { AlsoWaiting, AskView, OnlyInTheApp } from "./answer-view";

async function Asks({ open, sent }: { open?: string; sent: boolean }) {
  const cards = await askCards();
  if (cards === "unreachable") return <p className="hub-card ask-none">{tx("We couldn't reach your Sticks. Open this page again in a minute.")}</p>;
  const all = cards === "none" ? [] : cards;
  const card = all.find((c) => c.message === open) ?? all[0];
  const locale = currentLocale();
  const now = new Date();
  const when = card && askedAt(card.asked_at, now, locale);
  // A tender or grant goes by what the work is; every other question keeps the Stick's own words.
  const finds = new Map(await Promise.all(all.map(async (c) => [c, c.site ? null : await findOf(c.full || c.question)] as const)));
  const find = card && finds.get(card);
  const titleOf = (f: Find) => {
    const grant = f.kind === "grant";
    return f.title || `${tx(grant ? "Grant" : "Tender")} ${f.number}`;
  };
  const asks = (c: AskCard) => {
    const f = finds.get(c);
    if (c.site) return tx("Can I open {site} to read it?").replace("{site}", c.site);
    return f ? titleOf(f) : plainDays(c.question, now, locale);
  };
  return (
    <>
      {sent && (
        <p role="status" className="ask-sent">
          <RiCheckLine aria-hidden="true" />
          {tx("Your answer is sent.")}
        </p>
      )}
      {!card ? (
        <p className="hub-card ask-none">{tx("Nothing is waiting for your answer")}</p>
      ) : (
        <div className={all.length > 1 ? "ask-page has-more" : "ask-page"}>
          <AskView
            key={card.message}
            card={{
              ...card,
              said: plainDays(card.said, now, locale),
              full: find ? titleOf(find) : plainDays(card.full, now, locale),
              detail: plainDays(find ? card.detail.split("\n").map((line) => plainCase(line, find.from)).join("\n") : card.detail, now, locale),
            }}
            find={
              find
                ? {
                    facts: [
                      ...(find.business ? [{ label: tx("For"), value: find.business }] : []),
                      ...(find.from ? [{ label: tx("From"), value: find.from }] : []),
                      ...(find.closes ? [{ label: tx("Closes"), value: dayInYear(find.closes, now, locale) }] : []),
                      ...(find.title && find.number ? [{ label: tx("Number"), value: find.number }] : []),
                    ],
                    question: tx("Should I take it on?"),
                  }
                : undefined
            }
            look={lookOf(card.stick)}
            job={jobOf(card.stick.role)}
            asked={
              when!.day === "today"
                ? tx("asked {time} today").replace("{time}", when!.time)
                : when!.day === "yesterday"
                  ? tx("asked {time} yesterday").replace("{time}", when!.time)
                  : tx("asked {time}").replace("{time}", `${when!.time}, ${when!.day}`)
            }
            answerBy={card.answer_by && !find ? tx("Answer by {day}").replace("{day}", dayMonth(card.answer_by, locale)) : undefined}
          >
            {card.in_app ? <OnlyInTheApp /> : <AnswerForm message={card.message} options={optionsOf(card, !!find)} typed={card.typed} />}
          </AskView>
          {all.length > 1 && (
            <AlsoWaiting
              rows={all
                .filter((c) => c !== card)
                .map((c) => ({ message: c.message, name: c.stick.name, question: asks(c) }))}
            />
          )}
        </div>
      )}
    </>
  );
}

export default async function AnswerPage({ searchParams }: { searchParams: Promise<{ ask?: string; sent?: string }> }) {
  const { staff } = await getPanel(); // signed in, or on to the sign-in page
  if (!staff && (await getUnpaid())) redirect("/handson"); // a Stick that has stopped can't act on an answer
  const { ask, sent } = await searchParams;
  return (
    <div className="home">
      <WorkHead title={tx("Waiting for you")} back={{ href: "/handson", label: "Home" }} />
      <Suspense key={`${ask}${sent}`} fallback={<div className="shimmer ask-loading" aria-hidden="true" />}>
        <Asks open={ask} sent={sent === "1"} />
      </Suspense>
    </div>
  );
}
