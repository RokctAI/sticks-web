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

// The signed-in home, in the Sticks app's own design (Ray 2027-01-01: "Website
// dashboard is still bad I think it should use design language of sticks
// app"): the person's Sticks on top, the most senior one open, whoever needs
// an answer open beside the answers, then the figures in one card and the
// other Sticks in short rows, in the order of the app's home. A figure that
// nothing can give is left out. The platform's own parts come from the SDK
// whose job they are (./home-parts.ts), the business's from its books and its
// Sticks. Each part loads on its own, so a slow one holds up nothing else.

import { cache, Suspense, type ReactNode } from "react";
import Link from "next/link";
import { RiArrowRightSLine, RiCheckLine } from "@remixicon/react";

import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";
import { PlatformGatewayError, platformCall } from "@/app/services/base/platform-gateway";
import { LOOKS } from "@/components/custom/landing/sticks-art";

import { optionsOf } from "./answer/options";
import { askCards, creditPacks, creditsNow, sticksHome, teams, type AskCard, type CreditsNow } from "./engine";
import { findOf } from "./finds";
import { count, dayInYear, endedAt, greetingAt, jobOf, money, monthOfSales, plainDays, weekday, type Sales } from "./home-format";
import { NewButton, QuickAnswer } from "./home-new";
import { from, loadParts, type Attention } from "./home-parts";
import { Figures, FiguresLoading, InTheApp, PageHead, SpaceFold, StickFace, StickOpen, StickRow, StickSide, TeamLoading, WaitingRow, type Figure } from "./home-view";
import { addsFor, currentPage, HOME, SETUP, stickHref } from "./menu";
import { PageIcon } from "./panel-look";
import { getPanel, type Panel } from "./person";
import { onHome } from "./setup/questions";
import { setupWaits } from "./setup/setup";
import { lookOf } from "./stick-look";
import type { TeamStick } from "./team";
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

/** The questions of the owner's plan, until it stands. A new owner who never opened the app meets them here (agent queue item 1269). */
async function setUp(): Promise<Attention[]> {
  const w = await setupWaits().catch(() => null);
  if (!w || !onHome(w)) return [];
  const note = w.toConfirm
    ? w.toConfirm === 1 ? tx("1 answer to confirm") : tx("{n} answers to confirm").replace("{n}", count(w.toConfirm))
    : w.stillNeeded
      ? w.stillNeeded === 1 ? tx("1 needed answer is left") : tx("{n} needed answers are left").replace("{n}", count(w.stillNeeded))
      : tx("Press Finish and your Sticks work from it");
  return [{ title: tx(SETUP.label), note, href: SETUP.href, go: tx("Set up") }];
}

/** What waits that no Stick asks: the questions of a new business, a server that is down, a new error, a late invoice. */
async function otherThings(panel: Panel, sales: Promise<Sales | null>): Promise<Attention[]> {
  if (panel.staff) {
    const [setup, parts] = await Promise.all([setUp(), loadParts().then((all) => Promise.all(all.map((part) => from(part, (p) => p.attention?.()))))]);
    return [...parts.filter((a) => a !== null), ...setup];
  }
  const [setup, books] = await Promise.all([setUp(), sales]);
  if (!books?.late || !panel.pages.some((p) => p.href === "/handson/invoices")) return setup;
  return [...setup, { title: lateWords(books.late), note: tx("{money} owed to you").replace("{money}", money(books.owed, books.currency)), href: "/handson/invoices?show=late", go: tx("Look at them") }];
}

/** Who asks, as the open card and the short row both draw them. */
const asker = (card: AskCard, v2?: ReadonlySet<string>) => ({
  name: card.stick.name,
  role: jobOf(card.stick.role),
  look: lookOf({ ...card.stick, v2: v2?.has(card.stick.id) || undefined }),
  id: `ask-${card.message}`,
  state: "waiting" as const,
  opens: stickHref(card.stick.id),
});

function Question({ card, find, large, v2 }: { card: AskCard; find: Find | null; large: boolean; v2: ReadonlySet<string> }) {
  const now = new Date();
  const locale = currentLocale();
  const href = `/handson/answer?ask=${encodeURIComponent(card.message)}`;
  const who = asker(card, v2);
  const options = optionsOf(card, !!find);
  // Two answers at most, and only where the card says all there is to read before one of them.
  const quick = large && !card.in_app && !card.draft && !card.site && options.length > 0 && options.length <= 2 && (find || !card.detail);
  const grant = find?.kind === "grant";
  const found = find && (find.business
    ? tx(grant ? "{name} found a grant for {business}" : "{name} found a tender for {business}")
    : tx(grant ? "{name} found a grant for you" : "{name} found a tender for you"));
  const closes = find?.closes && tx("closes {day}").replace("{day}", dayInYear(find.closes, now, locale));
  const by = card.answer_by && tx("Answer by {day}").replace("{day}", dayInYear(card.answer_by, now, locale));
  const says = find
    ? {
        over: found!.replace("{name}", card.stick.name).replace("{business}", find.business),
        title: find.title || `${tx(grant ? "Grant" : "Tender")} ${find.number}`,
        note: [find.from, closes].filter(Boolean).join(", "),
      }
    : {
        over: undefined,
        title: card.site ? tx("Can I open {site} to read it?").replace("{site}", card.site) : plainDays(card.question, now, locale),
        note: by || undefined,
      };
  if (!large)
    return (
      <WaitingRow face={<StickFace {...who} />} {...says} over={says.over ?? tx("{name} is waiting for you").replace("{name}", who.name)} href={href}>
        <Link href={href} className="hub-btn hub-btn-quiet is-small">
          {tx("Answer")}
        </Link>
      </WaitingRow>
    );
  return (
    <StickOpen {...who} {...says} href={href}>
      {quick ? (
        <QuickAnswer message={card.message} options={options} />
      ) : (
        <Link href={href} className="hub-btn">
          {tx("Answer")}
        </Link>
      )}
    </StickOpen>
  );
}

/** Several tenders and grants found are one row, called opportunities (Ray 2026-12-24); they open one after the other. */
function Opportunities({ all, large, v2 }: { all: { card: AskCard; find: Find }[]; large: boolean; v2: ReadonlySet<string> }) {
  const { card } = all[0];
  const who = asker(card, v2);
  const href = `/handson/answer?ask=${encodeURIComponent(card.message)}`;
  const names = new Set(all.map((a) => a.card.stick.name));
  const first = all.map((a) => a.find.closes).filter(Boolean).sort()[0];
  const title = tx("{n} opportunities for you").replace("{n}", count(all.length));
  const note = first && tx("The first closes {day}").replace("{day}", dayInYear(first, new Date(), currentLocale()));
  const over = names.size > 1 ? tx("Your Sticks are waiting for you") : undefined;
  return large ? (
    <StickOpen {...who} over={over} title={title} note={note} href={href}>
      <Link href={href} className="hub-btn">
        {tx("Look at them")}
      </Link>
    </StickOpen>
  ) : (
    <WaitingRow face={<StickFace {...who} />} over={over ?? tx("{name} is waiting for you").replace("{name}", who.name)} title={title} note={note} href={href}>
      <Link href={href} className="hub-btn hub-btn-quiet is-small">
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
      face={<StickFace look={LOOKS.accounts} id="face-credits" state={out ? "resting" : undefined} />}
      over={out ? tx("Your Sticks have stopped") : undefined}
      title={out ? tx("You have used all your credits. Your work so far is saved.") : tx("Your credits run out soon")}
      note={day ? tx("New credits come on {day}").replace("{day}", day) : undefined}
      href="/handson/credits"
    >
      {sale && (
        <Link href="/handson/credits" className={`hub-btn is-small${out ? "" : " hub-btn-quiet"}`}>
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
  <WaitingRow face={<StickFace look={LOOKS.secretary} id="face-stopped" state="resting" />} title={tx("Your Sticks have stopped until your plan is open again")} />
);

/** What waits for an answer, with each question's find, and the Sticks that the page shows open because of it. */
const waiting = cache(async () => {
  const [asks, team] = await Promise.all([askCards(), teams()]);
  const senior = team?.senior;
  // The most senior Stick is on top, its question with it; the others stay in the order they asked.
  const cards = (typeof asks === "string" ? [] : [...asks]).sort((a, b) => Number(b.stick.id === senior) - Number(a.stick.id === senior));
  const read = await Promise.all(cards.map(async (card) => ({ card, find: card.site ? null : await findOf(card.full || card.question) })));
  const found = read.filter((r): r is { card: AskCard; find: Find } => r.find !== null);
  const several = found.length > 1;
  const rows = several ? read.filter((r) => !r.find || r === found[0]) : read;
  const shown = rows.slice(0, SHOWN);
  const all = team?.teams.flatMap((t) => t.sticks) ?? [];
  const lead = all.find((s) => s.id === senior && !shown.some((r) => r.card.stick.id === s.id));
  return {
    asks, shown, found, several, lead, more: rows.length - shown.length, teams: team?.teams ?? [], all,
    v2: new Set(all.filter((s) => s.v2).map((s) => s.id)),
    open: new Set([...shown.map((r) => r.card.stick.id), ...(lead ? [lead.id] : [])]),
  };
});

const drawn = (s: TeamStick) => ({ name: s.name, role: s.role, look: lookOf(s), id: `stick-${s.id}`, state: s.state, opens: stickHref(s.id) });

/** On top: the most senior Stick, open, and everything that waits for this person. */
async function Waiting({ panel, sales }: { panel: Panel; sales: Promise<Sales | null> }) {
  const [now, others, credits] = await Promise.all([waiting(), otherThings(panel, sales), shortOfCredits(panel)]);
  const { asks, shown, found, several, lead, more, v2, teams } = now;
  const locale = currentLocale();
  const pageOf = (href: string) => currentPage([...panel.pages, SETUP], href.split("?")[0]) ?? "";
  const hub = teams.find((t) => t.hub);
  return (
    <div className="home-team">
      {credits?.now.state === "out" && <CreditsRow {...credits} />}
      {hub && <p className="home-label">{hub.name}</p>}
      {lead && (
        <StickOpen {...drawn(lead)} time={lead.at ? endedAt(lead.at, new Date(), locale) : undefined} line={lead.line || (lead.state === "resting" ? tx("Nothing finished yet") : undefined)} />
      )}
      {shown.map(({ card, find }, i) => {
        const large = i === 0 && credits?.now.state !== "out";
        return several && find ? <Opportunities key="opportunities" all={found} large={large} v2={v2} /> : <Question key={card.message} card={card} find={find} large={large} v2={v2} />;
      })}
      {more > 0 && (
        <Link href="/handson/answer" className="hub-card home-more">
          {tx("{n} more waiting").replace("{n}", count(more))}
          <RiArrowRightSLine aria-hidden="true" />
        </Link>
      )}
      {asks === "unreachable" && (
        <WaitingRow face={<StickFace look={LOOKS.operations} id="face-away" state="resting" />} title={tx("We couldn't reach your Sticks. Open this page again in a minute.")} />
      )}
      {credits?.now.state === "low" && <CreditsRow {...credits} />}
      {others.map((a) => (
        <WaitingRow key={a.title} face={<span className="page-face"><PageIcon href={pageOf(a.href)} /></span>} title={a.title} note={a.note}>
          <Link href={a.href} className="hub-btn hub-btn-quiet is-small">
            {a.go}
          </Link>
        </WaitingRow>
      ))}
      {!lead && !shown.length && !others.length && !credits && asks !== "unreachable" && (
        <WaitingRow face={<StickFace look={LOOKS.secretary} id="face-none" />} title={tx("Nothing is waiting for your answer")} note={tx("Your Sticks tell you here when they need you.")} />
      )}
    </div>
  );
}

/** The other Sticks, a short row each: the hub's own or the only space's first, every other space under a row that folds. */
async function TheOthers() {
  const { teams, open } = await waiting();
  const now = new Date(), locale = currentLocale();
  const rowsOf = (sticks: TeamStick[]) =>
    sticks.filter((s) => !open.has(s.id)).map((s) => <StickRow key={s.id} {...drawn(s)} line={s.line} time={s.at ? endedAt(s.at, now, locale) : ""} unread={s.unread} />);
  if (!teams.some((t) => t.sticks.some((s) => !open.has(s.id)))) return null;
  const folds = teams.filter((t) => !t.hub && teams.length > 1);
  return (
    <div className="home-team is-rest">
      {teams.filter((t) => !folds.includes(t)).flatMap((t) => rowsOf(t.sticks))}
      {folds.map((t) => (
        <SpaceFold key={t.id} name={t.name} sticks={t.sticks.length}>
          {rowsOf(t.sticks)}
        </SpaceFold>
      ))}
    </div>
  );
}

/** The quiet line under the greeting: how many Sticks are busy, as in the app; without a team how many things wait. */
async function HowMany({ panel, sales }: { panel: Panel; sales: Promise<Sales | null> }) {
  const all = (await teams())?.teams.flatMap((t) => t.sticks) ?? [];
  if (all.length) {
    const busy = all.filter((s) => s.state === "working" || s.state === "waiting").length;
    return <>{tx("{a} of {b} busy").replace("{a}", count(busy)).replace("{b}", count(all.length))} · {weekday(new Date(), currentLocale())}</>;
  }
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
        ...(books ? [{ label: tx("Owed to you"), value: money(books.owed, books.currency), note: books.late === 0 ? tx("nothing is late") : lateWords(books.late), warn: books.late > 0 }] : []),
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

/** The Stick that was pressed, in place of the figures. One that is gone leaves them there. */
async function OneStick({ id, children }: { id: string; children: ReactNode }) {
  const { all, asks } = await waiting();
  const stick = all.find((s) => s.id === id);
  if (!stick) return children;
  const now = new Date(), locale = currentLocale();
  const mine = typeof asks === "string" ? [] : asks.filter((card) => card.stick.id === id);
  return (
    <StickSide {...drawn(stick)} id={`side-${id}`} line={stick.line} time={stick.at ? endedAt(stick.at, now, locale) : ""} close={HOME.href}>
      {mine.map((card) => (
        <div key={card.message} className="hub-card stick-asks">
          <h3>{card.site ? tx("Can I open {site} to read it?").replace("{site}", card.site) : plainDays(card.question, now, locale)}</h3>
          <Link href={`/handson/answer?ask=${encodeURIComponent(card.message)}`} className="hub-btn is-small">
            {tx("Answer")}
          </Link>
        </div>
      ))}
    </StickSide>
  );
}

async function Sections(): Promise<ReactNode> {
  const parts = await loadParts();
  return (await Promise.all(parts.map((part) => from(part, (p) => p.section?.())))).map((section, i) => <div key={i}>{section}</div>);
}

export default async function PanelHome({ searchParams }: { searchParams: Promise<{ sent?: string; stick?: string | string[] }> }) {
  const [panel, { sent, stick }] = await Promise.all([getPanel(), searchParams]);
  const { staff, pages } = panel;
  const unpaid = staff ? null : await getUnpaid();
  const left = quotesLeft(unpaid);
  const adds = addsFor(pages, left).map((a) => ({ ...a, note: a.note && tx(a.note).replace("{n}", String(left)) }));
  const sales = staff ? Promise.resolve(null) : homeSales();
  const glance = (
    <div className="pane-side home-side">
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
  return (
    <div className="home is-dashboard">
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
        <Suspense fallback={<TeamLoading />}>
          <Waiting panel={panel} sales={sales} />
        </Suspense>
      )}
      {/* On a computer these stand beside the page, in its third part; on a phone under it, in the app's order (./home.css). */}
      {typeof stick === "string" && !unpaid ? (
        <Suspense key={stick} fallback={<div className="pane-side home-side"><FiguresLoading /></div>}>
          <OneStick id={stick}>{glance}</OneStick>
        </Suspense>
      ) : (
        glance
      )}
      {!unpaid && (
        <Suspense fallback={null}>
          <TheOthers />
        </Suspense>
      )}
    </div>
  );
}
