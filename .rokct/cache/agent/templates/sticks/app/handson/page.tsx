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

// The signed-in home (Ray 2026-12-22: "Build it"). The large card is the
// question that has waited longest for this person; with none it is the next
// thing worth looking at. The small cards hold one figure each, and a figure
// that nothing can give leaves its card out. The platform's own figures come
// from the SDK whose job they are (./home-parts.ts), the business's from its
// books and its Sticks. Each part loads on its own, so a slow one holds up
// nothing else.

import { Suspense, type ReactNode } from "react";

import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";
import { PlatformGatewayError, platformCall } from "@/app/services/base/platform-gateway";
import { LOOKS } from "@/components/custom/landing/sticks-art";

import { sticksHome, type WaitingQuestion } from "./engine";
import { findOf } from "./finds";
import { askedAt, count, dayInYear, dayMonth, jobOf, money, monthOfSales, plainDays, type Sales } from "./home-format";
import { platformParts, type HomePart } from "./home-parts";
import { DoIt, FigureCard, FiguresLoading, InTheApp, NowCard, NowLoading, type Figure } from "./home-view";
import { getPanel } from "./person";
import { lookOf } from "./stick-look";

/** The month's sales, or null where this person or this plan has no invoices to read. */
async function homeSales(): Promise<Sales | null> {
  try {
    return await platformCall<Sales>("api.erp.home_sales", {}, { throwOnError: true });
  } catch (e) {
    if (!(e instanceof PlatformGatewayError && (e.status === 403 || e.status === 404))) console.error("the home's sales were not read", e);
    return null;
  }
}

/** What one part gives, or null: a part that fails leaves only its own card out. */
async function from<T>(part: HomePart, give: (part: HomePart) => Promise<T> | undefined): Promise<T | null> {
  try {
    return (await give(part)) ?? null;
  } catch (e) {
    console.error("a part of the home was not read", e);
    return null;
  }
}

const loadParts = () => Promise.all(platformParts.map(async (load) => (await load()).default));

async function Question({ first, more }: { first: WaitingQuestion; more: number }) {
  const now = new Date();
  const locale = currentLocale();
  const go = { href: `/handson/answer?ask=${encodeURIComponent(first.message)}`, label: tx("Answer") };
  const others = more > 0 ? { href: "/handson/answer", label: tx("{n} more waiting").replace("{n}", count(more)) } : undefined;
  const find = first.site ? null : await findOf(first.question);
  if (find) {
    const grant = find.kind === "grant";
    const word = tx(grant ? "Grant" : "Tender");
    const found = find.business
      ? tx(grant ? "{name} found a grant for {business}" : "{name} found a tender for {business}")
      : tx(grant ? "{name} found a grant for you" : "{name} found a tender for you");
    return (
      <NowCard
        who={found.replace("{name}", first.stick.name).replace("{business}", find.business)}
        title={find.title || `${word} ${find.number}`}
        small={find.title && find.number ? `${word} ${find.number}` : undefined}
        facts={[
          ...(find.from ? [{ label: tx("From"), value: find.from }] : []),
          ...(find.closes ? [{ label: tx("Closes"), value: dayInYear(find.closes, now, locale) }] : []),
        ]}
        go={go}
        more={others}
        look={lookOf(first.stick)}
        rows
      />
    );
  }
  const { time, day } = askedAt(first.asked_at, now, locale);
  const asked = day === "today" ? tx("{time} today") : day === "yesterday" ? tx("{time} yesterday") : `{time}, ${day}`;
  return (
    <NowCard
      who={tx("{name} is waiting for you").replace("{name}", first.stick.name)}
      title={first.site ? tx("Can I open {site} to read it?").replace("{site}", first.site) : plainDays(first.question, now, locale)}
      facts={[
        ...(first.stick.role ? [{ label: tx("Job"), value: jobOf(first.stick.role) }] : []),
        { label: tx("Asked"), value: asked.replace("{time}", time) },
        ...(first.answer_by ? [{ label: tx("Answer by"), value: dayMonth(first.answer_by, locale) }] : []),
      ]}
      go={go}
      more={others}
      look={lookOf(first.stick)}
    />
  );
}

async function Now({ staff, sales }: { staff: boolean; sales: Promise<Sales | null> }) {
  const home = await sticksHome();
  if (typeof home !== "string" && home.waiting.first) return <Question first={home.waiting.first} more={home.waiting.count - 1} />;
  if (staff) {
    for (const part of await loadParts()) {
      const next = await from(part, (p) => p.attention?.());
      if (next) return <NowCard who={next.note} title={next.title} go={{ href: next.href, label: next.go }} look={LOOKS.books} />;
    }
  }
  if (home === "unreachable") {
    return <NowCard who={tx("Your Sticks")} title={tx("We couldn't reach your Sticks. Open this page again in a minute.")} look={LOOKS.operations} />;
  }
  const books = await sales;
  if (books && books.late > 0) {
    return (
      <NowCard
        who={tx("Nothing is waiting for your answer")}
        title={books.late === 1 ? tx("1 invoice is late") : tx("{n} invoices are late").replace("{n}", count(books.late))}
        facts={[{ label: tx("Owed to you"), value: money(books.owed, books.currency) }]}
        look={LOOKS.accounts}
      />
    );
  }
  return <NowCard who={tx("Your Sticks")} title={tx("Nothing is waiting for your answer")} look={LOOKS.secretary} />;
}

async function Figures({ staff, sales }: { staff: boolean; sales: Promise<Sales | null> }) {
  const locale = currentLocale();
  const [home, books, parts] = await Promise.all([
    sticksHome(),
    sales,
    staff ? loadParts().then((all) => Promise.all(all.map((part) => from(part, (p) => p.figures?.())))) : [],
  ]);
  const sticks = typeof home === "string" ? null : home;
  const used = staff ? (sticks?.platform?.credits ?? sticks?.credits) : sticks?.credits;
  const credits: Figure[] = used?.days.length
    ? [{
        label: tx("Credits used"),
        value: count(used.total),
        note: tx("in 30 days"),
        line: { points: used.days.map((d) => d.credits), from: dayMonth(used.days[0].date, locale), to: tx("Today") },
      }]
    : [];
  let figures: Figure[];
  if (staff) {
    const [first, ...rest] = parts.flatMap((f) => f ?? []);
    figures = [...(first ? [first] : []), ...credits, ...rest];
  } else {
    const month = books && monthOfSales(books, locale);
    figures = [
      ...(month
        ? [{
            label: tx("Sales this month"),
            value: month.value,
            note: tx("invoiced so far"),
            line: { points: month.points, from: month.from, to: tx("Today") },
          }]
        : []),
      ...credits,
      ...(books
        ? [{
            label: tx("Owed to you"),
            value: money(books.owed, books.currency),
            note: books.late === 0 ? tx("nothing is late") : books.late === 1 ? tx("1 invoice is late") : tx("{n} invoices are late").replace("{n}", count(books.late)),
          }]
        : []),
      ...(sticks
        ? [{
            label: tx("Open tasks"),
            value: count(sticks.tasks.open),
            note: sticks.tasks.doing ? tx("Sticks are busy with {n}").replace("{n}", count(sticks.tasks.doing)) : tx("no Stick is busy now"),
          }]
        : []),
    ];
  }
  return (
    <div className="home-figures">
      {figures.map((f) => (
        <FigureCard key={f.label} {...f} />
      ))}
    </div>
  );
}

async function Sections(): Promise<ReactNode> {
  const parts = await loadParts();
  return (await Promise.all(parts.map((part) => from(part, (p) => p.section?.())))).map((section, i) => <div key={i}>{section}</div>);
}

export default async function PanelHome() {
  const { staff, pages } = await getPanel();
  const adds = staff ? [] : pages.flatMap((p) => p.add ?? []);
  const sales = staff ? Promise.resolve(null) : homeSales();
  return (
    <div className="home">
      <header>
        <p className="hub-kicker">{staff ? tx("Platform") : tx("Business")}</p>
        <h1 className="text-3xl md:text-4xl">{tx(staff ? "Your platform" : "Your business")}</h1>
      </header>
      <div className="home-top">
        <Suspense fallback={<NowLoading />}>
          <Now staff={staff} sales={sales} />
        </Suspense>
        <Suspense fallback={<FiguresLoading />}>
          <Figures staff={staff} sales={sales} />
        </Suspense>
      </div>
      {staff ? (
        <Suspense fallback={<div className="shimmer home-section-loading" aria-hidden="true" />}>
          <Sections />
        </Suspense>
      ) : (
        <>
          {adds.length > 0 && <DoIt adds={adds} />}
          <InTheApp />
        </>
      )}
    </div>
  );
}
