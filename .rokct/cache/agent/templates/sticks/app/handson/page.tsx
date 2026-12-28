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

// The signed-in home, in the look Ray saw on 2026-12-24 ("Renders are fine"):
// what waits for this person on top, with the answers beside it, then the
// figures side by side, then cards. A figure that nothing can give is left
// out. The platform's own parts come from the SDK whose job they are
// (./home-parts.ts), the business's from its books and its Sticks. Each part
// loads on its own, so a slow one holds up nothing else.

import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { RiArrowRightSLine, RiCheckLine } from "@remixicon/react";

import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";
import { PlatformGatewayError, platformCall } from "@/app/services/base/platform-gateway";
import { LOOKS } from "@/components/custom/landing/sticks-art";

import { optionsOf } from "./answer/options";
import { askCards, creditPacks, creditsNow, sticksHome, type AskCard, type CreditsNow } from "./engine";
import { findOf } from "./finds";
import { count, dayInYear, greetingAt, jobOf, money, monthOfSales, plainDays, type Sales } from "./home-format";
import { NewButton, QuickAnswer } from "./home-new";
import { from, loadParts, type Attention } from "./home-parts";
import { Figures, FiguresLoading, InTheApp, PageHead, StickFace, WaitingCard, WaitingLoading, WaitingRow, type Figure } from "./home-view";
import { addsFor, currentPage } from "./menu";
import { PageIcon } from "./panel-look";
import { getPanel, type Panel } from "./person";
import { lookOf } from "./stick-look";
import type { Find } from "./tender-find";
import { getUnpaid, quotesLeft } from "./unpaid";

/** The month's sales, or null where this person or this plan has no invoices to read. */
async function homeSales(): Promise<Sales | null> {
  try {
    return await platformCall<Sales>("api.erp.home_sales", {}, { throwOnError: true });
  } catch (e) {
    if (!(e instanceof PlatformGatewayError && (e.status === 403 || e.status === 404))) console.error("the home's sales were not read", e);
    return null;
  }
}

/** The questions shown on the home itself; the others are one press away. */
const SHOWN = 3;

const lateWords = (late: number) => (late === 1 ? tx("1 invoice is late") : tx("{n} invoices are late").replace("{n}", count(late)));

/** What waits that no Stick asks: a server that is down, a new error, a late invoice. */
async function otherThings(panel: Panel, sales: Promise<Sales | null>): Promise<Attention[]> {
  if (panel.staff) {
    const parts = await loadParts();
    return (await Promise.all(parts.map((part) => from(part, (p) => p.attention?.())))).filter((a) => a !== null);
  }
  const books = await sales;
  if (!books?.late || !panel.pages.some((p) => p.href === "/handson/invoices")) return [];
  return [{ title: lateWords(books.late), note: tx("{money} owed to you").replace("{money}", money(books.owed, books.currency)), href: "/handson/invoices?show=late", go: tx("Look at them") }];
}

function Question({ card, find, large }: { card: AskCard; find: Find | null; large: boolean }) {
  const now = new Date();
  const locale = currentLocale();
  const href = `/handson/answer?ask=${encodeURIComponent(card.message)}`;
  const face = <StickFace look={lookOf(card.stick)} id={`face-${card.message}`} />;
  const options = optionsOf(card, !!find);
  // Two answers at most, and only where the row says all there is to read before one of them.
  const quick = large && !card.in_app && !card.draft && !card.site && options.length > 0 && options.length <= 2 && (find || !card.detail);
  const buttons = quick ? (
    <QuickAnswer message={card.message} options={options} />
  ) : (
    <Link href={href} className={`hub-btn${large ? "" : " hub-btn-quiet"}`}>
      {tx("Answer")}
    </Link>
  );
  if (find) {
    const grant = find.kind === "grant";
    const word = tx(grant ? "Grant" : "Tender");
    const found = find.business
      ? tx(grant ? "{name} found a grant for {business}" : "{name} found a tender for {business}")
      : tx(grant ? "{name} found a grant for you" : "{name} found a tender for you");
    const closes = find.closes && tx("closes {day}").replace("{day}", dayInYear(find.closes, now, locale));
    return (
      <WaitingRow
        face={face}
        large={large}
        over={found.replace("{name}", card.stick.name).replace("{business}", find.business)}
        title={find.title || `${word} ${find.number}`}
        note={[find.from, closes].filter(Boolean).join(", ")}
        href={href}
      >
        {buttons}
      </WaitingRow>
    );
  }
  const by = card.answer_by && tx("Answer by {day}").replace("{day}", dayInYear(card.answer_by, now, locale));
  return (
    <WaitingRow
      face={face}
      large={large}
      over={tx("{name} is waiting for you").replace("{name}", card.stick.name)}
      title={card.site ? tx("Can I open {site} to read it?").replace("{site}", card.site) : plainDays(card.question, now, locale)}
      note={[jobOf(card.stick.role), by].filter(Boolean).join(", ")}
      href={href}
    >
      {buttons}
    </WaitingRow>
  );
}

/** Several tenders and grants found are one row, called opportunities (Ray 2026-12-24); they open one after the other. */
function Opportunities({ all, large }: { all: { card: AskCard; find: Find }[]; large: boolean }) {
  const { card } = all[0];
  const names = new Set(all.map((a) => a.card.stick.name));
  const first = all.map((a) => a.find.closes).filter(Boolean).sort()[0];
  return (
    <WaitingRow
      face={<StickFace look={lookOf(card.stick)} id="face-opportunities" />}
      large={large}
      over={names.size === 1 ? tx("{name} is waiting for you").replace("{name}", card.stick.name) : tx("Your Sticks are waiting for you")}
      title={tx("{n} opportunities for you").replace("{n}", count(all.length))}
      note={first && tx("The first closes {day}").replace("{day}", dayInYear(first, new Date(), currentLocale()))}
    >
      <Link href={`/handson/answer?ask=${encodeURIComponent(card.message)}`} className={`hub-btn${large ? "" : " hub-btn-quiet"}`}>
        {tx("Look at them")}
      </Link>
    </WaitingRow>
  );
}

/** The business's credits are used up, or soon will be. sale: this website has packs to sell; without any there is no Top up. */
function CreditsRow({ now, sale }: { now: CreditsNow; sale: boolean }) {
  const out = now.state === "out";
  const day = now.renews_at && dayInYear(now.renews_at, new Date(), currentLocale());
  return (
    <WaitingRow
      face={<StickFace look={LOOKS.accounts} id="face-credits" />}
      large={out}
      over={out ? tx("Your Sticks have stopped") : undefined}
      title={out ? tx("You have used all your credits. Your work so far is saved.") : tx("Your credits run out soon")}
      note={day ? tx("New credits come on {day}").replace("{day}", day) : undefined}
      href="/handson/credits"
    >
      {sale && (
        <Link href="/handson/credits" className={`hub-btn${out ? "" : " hub-btn-quiet"}`}>
          {tx("Top up")}
        </Link>
      )}
    </WaitingRow>
  );
}

/** Nobody buys credits for the platform's own Sticks, so its people aren't told about any. */
async function shortOfCredits(panel: Panel): Promise<{ now: CreditsNow; sale: boolean } | null> {
  if (panel.staff) return null;
  const now = await creditsNow();
  if (typeof now === "string" || (now.state !== "out" && now.state !== "low")) return null;
  const packs = await creditPacks();
  return { now, sale: typeof packs !== "string" && packs.length > 0 };
}

/** A business whose plan has stopped: its Sticks ask nothing, and the card above says how to open it again. */
const Stopped = () => (
  <WaitingCard>
    <WaitingRow face={<StickFace look={LOOKS.secretary} id="face-stopped" />} title={tx("Your Sticks have stopped until your plan is open again")} />
  </WaitingCard>
);

async function Waiting({ panel, sales }: { panel: Panel; sales: Promise<Sales | null> }) {
  const [asks, others, credits] = await Promise.all([askCards(), otherThings(panel, sales), shortOfCredits(panel)]);
  const cards = typeof asks === "string" ? [] : asks;
  const read = await Promise.all(cards.map(async (card) => ({ card, find: card.site ? null : await findOf(card.full || card.question) })));
  const found = read.filter((r): r is { card: AskCard; find: Find } => r.find !== null);
  const several = found.length > 1;
  const rows = several ? read.filter((r) => !r.find || r === found[0]) : read;
  const shown = rows.slice(0, SHOWN);
  const more = rows.length - shown.length;
  const pageOf = (href: string) => currentPage(panel.pages, href.split("?")[0]) ?? "";
  return (
    <WaitingCard>
      {credits?.now.state === "out" && <CreditsRow {...credits} />}
      {shown.map(({ card, find }, i) => {
        const large = i === 0 && credits?.now.state !== "out";
        return several && find ? <Opportunities key="opportunities" all={found} large={large} /> : <Question key={card.message} card={card} find={find} large={large} />;
      })}
      {more > 0 && (
        <Link href="/handson/answer" className="waiting-more">
          {tx("{n} more waiting").replace("{n}", count(more))}
          <RiArrowRightSLine aria-hidden="true" />
        </Link>
      )}
      {asks === "unreachable" && (
        <WaitingRow face={<StickFace look={LOOKS.operations} id="face-away" />} title={tx("We couldn't reach your Sticks. Open this page again in a minute.")} />
      )}
      {credits?.now.state === "low" && <CreditsRow {...credits} />}
      {others.map((a) => (
        <WaitingRow key={a.title} face={<span className="page-face"><PageIcon href={pageOf(a.href)} /></span>} title={a.title} note={a.note}>
          <Link href={a.href} className="hub-btn hub-btn-quiet">
            {a.go}
          </Link>
        </WaitingRow>
      ))}
      {!cards.length && !others.length && !credits && asks !== "unreachable" && (
        <WaitingRow face={<StickFace look={LOOKS.secretary} id="face-none" />} title={tx("Nothing is waiting for your answer")} note={tx("Your Sticks tell you here when they need you.")} />
      )}
    </WaitingCard>
  );
}

/** The quiet line under the greeting: how many things wait. */
async function HowMany({ panel, sales }: { panel: Panel; sales: Promise<Sales | null> }) {
  const [asks, others, credits] = await Promise.all([askCards(), otherThings(panel, sales), shortOfCredits(panel)]);
  const n = (typeof asks === "string" ? 0 : asks.length) + others.length + (credits ? 1 : 0);
  if (asks === "unreachable" && !n) return null;
  return <>{n === 0 ? tx("Nothing waits for you.") : n === 1 ? tx("1 thing waits for you.") : tx("{n} things wait for you.").replace("{n}", count(n))}</>;
}

async function AllFigures({ staff, stopped, sales }: { staff: boolean; stopped: boolean; sales: Promise<Sales | null> }) {
  const [home, now, books, parts] = await Promise.all([
    sticksHome(),
    staff || stopped ? null : creditsNow(), // a pack of credits doesn't open a stopped plan
    sales,
    staff ? loadParts().then((all) => Promise.all(all.map((part) => from(part, (p) => p.figures?.())))) : [],
  ]);
  const sticks = typeof home === "string" ? null : home;
  const used = staff ? (sticks?.platform?.credits ?? sticks?.credits) : sticks?.credits;
  const credits: Figure[] = used?.days.length
    ? [{ label: tx("Credits used"), value: count(used.total), note: tx("in 30 days"), href: now && typeof now !== "string" && now.balance !== undefined ? "/handson/credits" : undefined, line: used.days.map((d) => d.credits) }]
    : [];
  if (staff) {
    const [first, second, ...rest] = parts.flatMap((f) => f ?? []);
    return <Figures figures={[...(first ? [first] : []), ...(second ? [second] : []), ...credits, ...rest]} />;
  }
  const month = books && monthOfSales(books);
  return (
    <Figures
      figures={[
        ...(month ? [{ label: tx("Sales this month"), value: month.value, note: tx("invoiced so far"), line: month.points }] : []),
        ...(books ? [{ label: tx("Owed to you"), value: money(books.owed, books.currency), note: books.late === 0 ? tx("nothing is late") : lateWords(books.late) }] : []),
        ...credits,
        ...(sticks
          ? [{
              label: tx("Open tasks"),
              value: count(sticks.tasks.open),
              note: stopped ? tx("your Sticks have stopped") : sticks.tasks.doing ? tx("Sticks are busy with {n}").replace("{n}", count(sticks.tasks.doing)) : tx("no Stick is busy now"),
            }]
          : []),
      ]}
    />
  );
}

async function Sections(): Promise<ReactNode> {
  const parts = await loadParts();
  return (await Promise.all(parts.map((part) => from(part, (p) => p.section?.())))).map((section, i) => <div key={i}>{section}</div>);
}

export default async function PanelHome({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const [panel, { sent }] = await Promise.all([getPanel(), searchParams]);
  const { staff, pages } = panel;
  const unpaid = staff ? null : await getUnpaid();
  const left = quotesLeft(unpaid);
  const adds = addsFor(pages, left).map((a) => ({ ...a, note: a.note && tx(a.note).replace("{n}", String(left)) }));
  const sales = staff ? Promise.resolve(null) : homeSales();
  return (
    <div className="home">
      <PageHead
        title={tx(greetingAt(new Date()))}
        note={
          unpaid ? undefined : (
            <p className="hub-muted">
              <Suspense fallback={<span className="shimmer page-note-loading" />}>
                <HowMany panel={panel} sales={sales} />
              </Suspense>
            </p>
          )
        }
      >
        <NewButton adds={adds} />
      </PageHead>
      {sent === "1" && (
        <p role="status" className="ask-sent">
          <RiCheckLine aria-hidden="true" />
          {tx("Your answer is sent.")}
        </p>
      )}
      {unpaid ? (
        <Stopped />
      ) : (
        <Suspense fallback={<WaitingLoading />}>
          <Waiting panel={panel} sales={sales} />
        </Suspense>
      )}
      <Suspense fallback={<FiguresLoading />}>
        <AllFigures staff={staff} stopped={!!unpaid} sales={sales} />
      </Suspense>
      {staff ? (
        <Suspense fallback={<div className="shimmer home-section-loading" aria-hidden="true" />}>
          <Sections />
        </Suspense>
      ) : (
        <InTheApp />
      )}
    </div>
  );
}
