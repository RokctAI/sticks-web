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

// The Sticks landing's client islands (agent_sdk 1.25.0): the header (its
// rule once the page scrolls, the light/dark switch through the shell's
// next-themes provider), the live feed (a new line every few seconds) and
// the ask you can answer. Every word is sticks-landing-config.ts's.
//
// Motion respects prefers-reduced-motion: the feed stands still on the
// lines it starts with, and the CSS drops every animation and transition.
// The header logo links to "/". The signed-in pages (app/handson) wear the
// same header without its buttons: they pass who is signed in, the logo opens
// their home, and Sign out stands where Sign in and Sign up were.

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import {
  RiAndroidFill,
  RiArrowDownSLine,
  RiArrowLeftRightLine,
  RiChromeFill,
  RiArrowRightLine,
  RiPhoneFill,
  RiCheckboxBlankCircleLine,
  RiCheckboxCircleFill,
  RiCloseLine,
  RiContrast2Line,
  RiEdit2Fill,
  RiEditLine,
  RiFilePdf2Line,
  RiForbid2Fill,
  RiLockLine,
  RiMailLine,
  RiMenuLine,
  RiQuestionLine,
  RiSendPlaneFill,
  RiTimeLine,
  RiUser3Fill,
} from "@remixicon/react";

import { StickHead } from "./sticks-art";
import { ZONE_CODES, type PriceRates } from "./sticks-sources";
import {
  FEED_START_MINUTES,
  STICKS_ASK,
  STICKS_ASK_AD,
  STICKS_END,
  STICKS_FEED,
  STICKS_HEADER,
  STICKS_NAV,
  STICKS_PRICING,
  STICKS_PRODUCT,
  STICKS_SIGN_IN,
  STICKS_SIGN_UP,
  STICKS_SITE_NAME,
  feedTime,
  moneyText,
  perGap,
} from "./sticks-landing-config";

import { HiddenEmail } from "@/components/custom/hidden-email.client";
import { LanguageToggle } from "@/components/custom/language-toggle";
import { ShimmerMark } from "@/components/ui/loading-shapes";

import { tx } from "@/app/lib/i18n/phrases";
/**
 * Get the app downloads for the visitor's device (Ray, 2026-12-07): an Android
 * phone gets the APK, a Windows PC the installer, anything else (or no file
 * in the release) scrolls to the download section.
 */
export function deviceDownload(
  userAgent: string,
  links: { android: string | null; windows: string | null },
): string | null {
  if (/android/i.test(userAgent)) return links.android;
  if (/windows/i.test(userAgent) && !/windows phone/i.test(userAgent)) return links.windows;
  return null;
}

export type AppLinks = { android: string | null; windows: string | null; chrome: string | null };

// The platforms' own marks in one colour, ink or white (Ray, 2026-12-08:
// "logos in one color. black or white"): the Android robot, today's flat
// four-pane Windows mark, and the Chrome wheel.
function AndroidLogo() {
  return <RiAndroidFill />;
}
function WindowsLogo() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
      <path fill="currentColor" d="M2 2h9.5v9.5H2zM12.5 2H22v9.5h-9.5zM2 12.5h9.5V22H2zM12.5 12.5H22V22h-9.5z" />
    </svg>
  );
}
function ChromeLogo() {
  return <RiChromeFill />;
}

export const APP_ICONS = { android: AndroidLogo, windows: WindowsLogo, chrome: ChromeLogo } as const;

/** The Get the app menu: Android and Windows, and Teach a Stick once the Chrome store has it, each through /download/<platform>. */
function GetAppMenu({ links }: { links: AppLinks }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div className="getapp" ref={box}>
      <button type="button" className="btn btn-ink btn-sm" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        <span className="wide-only">{tx(STICKS_HEADER.getApp)}</span>
        <span className="narrow-only">{tx(STICKS_HEADER.getAppShort)}</span>
        <i aria-hidden="true" className="caret">
          <RiArrowDownSLine />
        </i>
      </button>
      {open && (
        <div className="getapp-menu">
          {STICKS_HEADER.menu.filter((m) => m.key !== "chrome" || links.chrome).map((m) => {
            const key = m.key as keyof AppLinks;
            const Icon = APP_ICONS[key];
            const href = links[key];
            const body = (
              <>
                <span className={`getapp-ic ic-${key}`} aria-hidden="true">
                  <Icon />
                </span>
                <span className="getapp-txt">
                  <b>{tx(m.title)}</b>
                  <small>{tx(m.sub)}</small>
                </span>
              </>
            );
            return href ? (
              <a key={key} className="getapp-item" href={href} rel="noopener" data-download={key}>
                {body}
              </a>
            ) : (
              <span key={key} className="getapp-item is-soon" aria-disabled="true" title={STICKS_HEADER.soon} data-download={key}>
                {body}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}


/** The Product menu on computers: What a Stick does, Asks, How it works (queue 65). */
function ProductMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  // Hover opens it on a mouse (Ray 2026-12-15); a short close delay lets the
  // pointer cross into the menu without flicker. Touch and keys keep the click.
  const shut = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hover = (e: ReactPointerEvent, on: boolean) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(shut.current);
    if (on) setOpen(true);
    else shut.current = setTimeout(() => setOpen(false), 150);
  };
  useEffect(() => () => clearTimeout(shut.current), []);
  return (
    <div className="menu-pop" ref={box} onPointerEnter={(e) => hover(e, true)} onPointerLeave={(e) => hover(e, false)}>
      <button type="button" className="menu-btn" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        {tx(STICKS_PRODUCT.label)}
        <i aria-hidden="true" className="caret">
          <RiArrowDownSLine />
        </i>
      </button>
      {open && (
        <div className="getapp-menu menu-list">
          {STICKS_PRODUCT.items.map((item) => (
            <a key={item.href} className="menu-item" href={item.href} onClick={() => setOpen(false)}>
              {tx(item.label)}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Phones: one line with the wordmark, Get app and this menu (Ray 2026-12-22:
 * "Those don't need burger menu?"), the same button and sheet as the signed-in
 * pages. It holds what the wide header shows in its row, and the language.
 */
function PhoneMenu({ person }: { person?: HeaderPerson }) {
  const [open, setOpen] = useState(false);
  const path = usePathname() ?? "";
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  const At = person ? Link : "a"; // signed in, a page opens without loading the whole site again
  const entry = (href: string, label: string, hint?: string) => (
    <At key={href} className="phone-item" href={href} aria-current={(person?.here ?? path) === href ? "page" : undefined} onClick={() => setOpen(false)}>
      {tx(label)}
      {hint && <span className="phone-hint">{tx(hint)}</span>}
    </At>
  );
  return (
    <div className="phone-only">
      <button
        type="button"
        className="burger"
        aria-label={tx(open ? "Close menu" : "Open menu")}
        aria-expanded={open}
        aria-controls="phone-menu"
        onClick={() => setOpen((o) => !o)}
      >
        <i aria-hidden="true">{open ? <RiCloseLine /> : <RiMenuLine />}</i>
      </button>
      {open && (
        <div className="phone-menu" id="phone-menu">
          {person?.name && <b className="phone-name">{person.name}</b>}
          <nav aria-label={STICKS_HEADER.sections}>
            {person?.pages.map((page) => entry(page.href, page.label))}
            {!person && entry("/#pricing", "Pricing")}
            {!person && entry("/funding", "Funding")}
            {!person && entry(STICKS_SIGN_IN, "Sign in")}
            {!person && entry(STICKS_SIGN_UP, "Sign up", STICKS_HEADER.startHere)}
          </nav>
          <LanguageToggle className="lang" />
          {person && (
            <div className="phone-person">
              <span>{person.email}</span>{/* their own, only once signed in; house-rules: allow no-plain-email */}
              <SignOut leave={person.leave} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Who is signed in, for the header of their own pages: the same header without
 * the public pages' buttons (Ray 2026-12-24: "When I said same header I didn't
 * mean use same buttons").
 */
export interface HeaderPerson {
  /** Their pages, for the phone's menu; a computer has them beside the page. */
  pages: { href: string; label: string }[];
  /** The address of the page that is open. */
  here: string;
  /** Whose pages these are: their business's own name; "" for the people who run the platform, whose name the wordmark is. */
  name: ReactNode;
  email: string;
  leave: () => Promise<void>;
}

function SignOut({ leave }: { leave: () => Promise<void> }) {
  return (
    <form action={leave}>
      <button type="submit" className="sign-out">
        {tx("Sign out")}
      </button>
    </form>
  );
}

type HeaderProps = { country?: string } & ({ links: AppLinks; person?: undefined } | { links?: undefined; person: HeaderPerson });

export function SticksHeader({ links, country = "", person }: HeaderProps) {
  // The country code sits right after the wordmark, small and raised, as
  // rokct.ai draws it (Ray, 2026-12-08). The edge's code first; else the
  // visitor's time zone; else nothing rather than a guess.
  const code = useVisitorCountry(country);
  const [scrolled, setScrolled] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const At = person ? Link : "a";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={scrolled ? "top scrolled" : "top"}>
      <div className={person ? "wrap bar is-signed-in" : "wrap bar"}>
        <At className="brand" href={person ? "/handson" : "/"} aria-label={STICKS_HEADER.home}>
          {tx(STICKS_SITE_NAME)}
          {code && <sup className="brand-cc">{code}</sup>}
        </At>
        {!person && (
          <nav className="nav-links" aria-label={STICKS_HEADER.sections}>
            <ProductMenu />
            {STICKS_NAV.map((item) => (
              <a key={item.href} href={item.href}>
                {tx(item.label)}
              </a>
            ))}
          </nav>
        )}
        <div className="bar-end">
          <button
            type="button"
            className="icon-btn"
            aria-label={STICKS_HEADER.theme}
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          >
            <i aria-hidden="true">
              <RiContrast2Line />
            </i>
          </button>
          <LanguageToggle className="lang wide-only" />
          {person ? (
            <div className="wide-only">
              <SignOut leave={person.leave} />
            </div>
          ) : (
            <>
              <a className="sign-in" href={STICKS_SIGN_IN}>
                {tx("Sign in")}
              </a>
              <a className="sign-in sign-up" href={STICKS_SIGN_UP}>
                {tx("Sign up")}
              </a>
            </>
          )}
          {links && <GetAppMenu links={links} />}
          <PhoneMenu person={person} />
        </div>
      </div>
    </header>
  );
}

/** The footer's round app links, one per platform that has a file. */
export function FooterApps({ links }: { links: AppLinks }) {
  return (
    <nav className="foot-apps" aria-label={STICKS_HEADER.footerGet}>
      {STICKS_HEADER.menu.map((m) => {
        const key = m.key as keyof AppLinks;
        const Icon = APP_ICONS[key];
        const href = links[key];
        return href ? (
          <a key={key} className="foot-app" href={href} rel="noopener" aria-label={m.title} data-download={key}>
            <Icon />
          </a>
        ) : null;
      })}
    </nav>
  );
}

const PILL_ICONS = { ask: RiQuestionLine, msg: RiMailLine, hand: RiArrowLeftRightLine } as const;
const FIRST_LINES = 6;
const MAX_LINES = 7;

interface FeedLine {
  key: number;
  event: number;
  minutes: number;
}

function firstLines(): FeedLine[] {
  return Array.from({ length: FIRST_LINES }, (_, j) => ({
    key: j,
    event: j,
    minutes: FEED_START_MINUTES + j * 4,
  })).reverse();
}

export function SticksFeed() {
  const [lines, setLines] = useState<FeedLine[]>(firstLines);
  const next = useRef({ key: FIRST_LINES, event: FIRST_LINES, minutes: FEED_START_MINUTES + 23 });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      const n = next.current;
      const line = { key: n.key, event: n.event % STICKS_FEED.events.length, minutes: n.minutes };
      next.current = { key: n.key + 1, event: n.event + 1, minutes: n.minutes + 2 + (n.event % 3) };
      setLines((current) => [line, ...current].slice(0, MAX_LINES));
    }, 2600);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <ul className="feed" aria-live="off">
      {lines.map((line) => {
        const e = STICKS_FEED.events[line.event];
        const Pill = e.pill ? PILL_ICONS[e.pill] : null;
        return (
          <li key={line.key}>
            <StickHead stick={e.stick} size={40} id={`feed-${line.key}`} />
            <div>
              <div className="who">
                {tx(e.name)}
                <span>{tx(e.role)}</span>
              </div>
              <div className="what">{tx(e.what)}</div>
              {e.pill && Pill && (
                <span className={`pill ${e.pill}`}>
                  <i aria-hidden="true">
                    <Pill />
                  </i>
                  {tx(STICKS_FEED.pills[e.pill])}
                </span>
              )}
            </div>
            <time>{feedTime(line.minutes)}</time>
          </li>
        );
      })}
    </ul>
  );
}

type Answer = "ok" | "ed" | "no";

const OUTCOME_ICONS = { ok: RiCheckboxCircleFill, ed: RiEdit2Fill, no: RiForbid2Fill } as const;

export function SticksAsk() {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const card = STICKS_ASK.card;
  const Outcome = answer ? OUTCOME_ICONS[answer] : null;
  return (
    <div className="askcard">
      <span className="try">{tx(card.tryIt)}</span>
      <div className="ask-head">
        <div>
          <span className="chip">
            <i aria-hidden="true">
              <RiMailLine />
            </i>
            {tx(card.chip)}
          </span>
          <h3>{tx(card.title)}</h3>
          <div className="due">
            <i aria-hidden="true">
              <RiTimeLine />
            </i>
            {tx(card.due)}
          </div>
        </div>
        <StickHead stick="tumi" size={72} id="ask" />
      </div>
      <div className="chain" aria-label={card.chainLabel}>
        {card.chain.map((c) => (
          <span className="n-wrap" key={c.name}>
            <span className="n">
              <StickHead stick={c.stick} size={38} id={`chain-${c.stick}`} />
              {tx(c.name)}
              <small>{tx(c.did)}</small>
            </span>
            <i className="to" aria-hidden="true">
              <RiArrowRightLine />
            </i>
          </span>
        ))}
        <span className="n">
          <span className="you">
            <i aria-hidden="true">
              <RiUser3Fill />
            </i>
          </span>
          {tx(card.you.name)}
          <small>{tx(card.you.did)}</small>
        </span>
      </div>
      <p className="ask-why">{tx(card.why)}</p>
      <div className="mail">
        <div className="row">
          <span>{tx(card.to[0])}</span>
          <b><HiddenEmail {...card.to[1]} link={false} /></b>
        </div>
        <div className="row">
          <span>{tx(card.subject[0])}</span>
          <b>{tx(card.subject[1])}</b>
        </div>
        <div className="body">
          {tx(card.body)}
          <br />
          <span className="attach">
            <i aria-hidden="true">
              <RiFilePdf2Line />
            </i>
            {tx(card.attachment)}
          </span>
        </div>
      </div>
      <div className="guard">
        <i aria-hidden="true">
          <RiLockLine />
        </i>
        {tx(card.guard)}
      </div>
      {answer === null ? (
        <div className="ask-btns">
          <button type="button" className="yes" onClick={() => setAnswer("ok")}>
            <i aria-hidden="true">
              <RiSendPlaneFill />
            </i>
            {tx(card.send)}
          </button>
          <button type="button" onClick={() => setAnswer("ed")}>
            <i aria-hidden="true">
              <RiEditLine />
            </i>
            {tx(card.edit)}
          </button>
          <button type="button" onClick={() => setAnswer("no")}>
            <i aria-hidden="true">
              <RiCloseLine />
            </i>
            {tx(card.no)}
          </button>
        </div>
      ) : null}
      <div className={answer ? `outcome ${answer}` : "outcome"} role="status">
        {answer && Outcome ? (
          <>
            <i aria-hidden="true">
              <Outcome />
            </i>
            <span>{tx(card.outcomes[answer])}</span>
          </>
        ) : null}
      </div>
      {answer !== null && (
        <button type="button" className="reset" onClick={() => setAnswer(null)}>
          {tx(card.again)}
        </button>
      )}
    </div>
  );
}

// ---- The end card -------------------------------------------------------
// "Wait... what else can a Stick do?" (ad-style page, agent_sdk 1.35.0).
// When the card scrolls into view the question shows alone, then the
// stickers pop on one by one (1.6x down to 1x, a slight random tilt) into
// fixed spots, in a shuffled order with "And more..." last, then the plan
// line and the buttons fade in. It plays once. With reduced motion (or no
// IntersectionObserver) the finished card shows straight away. Nothing
// here is above the fold, so the first screen still holds still.

const STICKER_STEP_MS = 110;

/** A fixed shuffle (the same on server and client), "And more..." kept last. */
function shuffled(n: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  let seed = 7;
  for (let i = n - 1; i > 0; i--) {
    seed = (seed * 9301 + 49297) % 233280;
    const j = Math.floor((seed / 233280) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function SticksEndCard({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"wait" | "play" | "done">("wait");
  const all = STICKS_END.stickers.length + 1;
  const order = useMemo(() => shuffled(STICKS_END.stickers.length), []);
  const tilts = useMemo(() => Array.from({ length: all }, (_, i) => (((i * 37) % 11) - 5) * 1.1), [all]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      setState("done");
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          setState("play");
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const delay = (i: number) => 500 + i * STICKER_STEP_MS;
  const linesAt = delay(all) + 250;

  return (
    <div ref={ref} className={`endcard is-${state}`}>
      <div className="end-stage">
        <h2 id="end-h">
          {STICKS_END.title.map((line, i) => (
            <span key={line}>
              {i > 0 && <br />}
              {tx(line)}
            </span>
          ))}
        </h2>
        <ul className="stickers" aria-label={STICKS_END.label}>
          {STICKS_END.stickers.map((s, i) => (
            <li
              key={s.text}
              className={`sticker k-${s.tone}`}
              style={{ ["--tilt" as string]: `${tilts[i]}deg`, ["--at" as string]: `${delay(order.indexOf(i))}ms` }}
            >
              {tx(s.text)}
            </li>
          ))}
          <li
            className="sticker k-more"
            style={{ ["--tilt" as string]: `${tilts[all - 1]}deg`, ["--at" as string]: `${delay(all - 1)}ms` }}
          >
            {tx(STICKS_END.more)}
          </li>
        </ul>
      </div>
      <div className="end-after" style={{ ["--at" as string]: `${linesAt}ms` }}>
        <p>{tx(STICKS_END.plan)}</p>
        {children}
      </div>
    </div>
  );
}

// ---- The tender card plays Accept ------------------------------------------
// Ray 2026-12-08: the "Your Stick asks first." card shows being accepted,
// then the Stick at work, like the tenders ad. When the card is on screen
// the Accept button presses itself, the card turns into "Working on: ..."
// and lists every step; a loader works through them one by one (Ray:
// "show all then it move one by one"), ticking each off, the last still running. It plays
// once. Reduced motion (or no IntersectionObserver): the working card shows.

const ACCEPT_AT_MS = 1400;
const WORK_AT_MS = 1900;
const STEP_MS = 900;
/** Ray 2026-12-08 ("also do a call"): on the price step the Stick asks to
 * call the supplier; the yes is pressed, the call confirms the price, then
 * the work carries on. Times are after the price step starts. */
const CALL_ASK_MS = 600;
const CALL_PRESS_MS = 1900;
const CALL_DONE_MS = 2500;
const CALL_RESUME_MS = 4100;

type CallState = "none" | "ask" | "press" | "calling" | "done";

export function TenderAccept() {
  const ad = STICKS_ASK_AD.card;
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"ask" | "press" | "work">("ask");
  const [shown, setShown] = useState(0);
  const [call, setCall] = useState<CallState>("none");
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      setPhase("work");
      setShown(ad.steps.length);
      setCall("done");
      return;
    }
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        at(ACCEPT_AT_MS, () => setPhase("press"));
        at(WORK_AT_MS, () => setPhase("work"));
        let t = WORK_AT_MS + 300;
        ad.steps.forEach((_, i) => {
          at(t, () => setShown(i + 1));
          if (i === ad.callStep) {
            const start = t;
            at(start + CALL_ASK_MS, () => setCall("ask"));
            at(start + CALL_PRESS_MS, () => setCall("press"));
            at(start + CALL_DONE_MS, () => setCall("calling"));
            at(start + CALL_RESUME_MS, () => setCall("done"));
            t += CALL_RESUME_MS;
          } else {
            t += STEP_MS;
          }
        });
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [ad.steps, ad.callStep]);

  return (
    <div ref={ref} className={`match rise is-${phase}`} aria-label={ad.label}>
      {phase !== "work" ? (
        <>
          <span className="kind">{tx(ad.kind)}</span>
          <b>{tx(ad.title)}</b>
          <span className="meta">
            {tx(ad.meta[0])}
            <span aria-hidden="true"> · </span>
            {tx(ad.meta[1])}
          </span>
          <span className="match-btns" aria-hidden="true">
            <span className="m-no">{tx(ad.decline)}</span>
            <span className="m-yes">{tx(ad.accept)}</span>
          </span>
        </>
      ) : (
        <div className="work" role="status">
          <b className="work-h">
            <span className="dot" aria-hidden="true" />
            {tx(ad.working)}
          </b>
          <ul>
            {ad.steps.map((step, i) => {
              const state = i < shown - 1 ? "done" : i === shown - 1 ? "now" : "todo";
              return (
                <li key={step} className={state}>
                  <i aria-hidden="true">
                    {state === "done" ? <RiCheckboxCircleFill /> : state === "now" ? <ShimmerMark className="w-[1em]" /> : <RiCheckboxBlankCircleLine />}
                  </i>
                  {tx(step)}
                </li>
              );
            })}
          </ul>
          {call !== "none" && (
            <div className={`call-ask is-${call}`}>
              <i aria-hidden="true">
                {call === "done" ? <RiCheckboxCircleFill /> : <RiPhoneFill />}
              </i>
              <span>
                {tx(call === "calling" ? ad.call.calling : call === "done" ? ad.call.done : ad.call.ask)}
              </span>
              {(call === "ask" || call === "press") && (
                <span className="match-btns" aria-hidden="true">
                  <span className="m-no">{tx(ad.call.no)}</span>
                  <span className="m-yes">{tx(ad.call.yes)}</span>
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---- Cards that come in one by one ----------------------------------------
// Ray 2026-12-08: the Who-talks-to-whom and house-rule cards must not all show
// at once, "like lazy load". Each card fades up on its own when it reaches
// the screen; cards still below stay hidden until the reader gets there.
// Cards that arrive together follow each other by 140 ms. No JS or reduced
// motion: nothing is hidden.

export function CardsReveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const root = document.querySelector(".stx");
    const cards = Array.from(document.querySelectorAll<HTMLElement>(".stx .line, .stx .rule"));
    if (!root || !cards.length) return;
    root.classList.add("cards-armed");
    const io = new IntersectionObserver(
      (entries) => {
        entries
          .filter((e) => e.isIntersecting)
          .forEach((e, i) => {
            const el = e.target as HTMLElement;
            el.style.transitionDelay = `${i * 140}ms`;
            el.classList.add("in");
            io.unobserve(el);
          });
      },
      { threshold: 0.6 },
    );
    cards.forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, []);
  return null;
}

/**
 * The visitor's country code: the edge's code first; else the visitor's time
 * zone; else "" rather than a guess. The header's code and the plan prices
 * both read it, so the wordmark's country and the price currency always agree.
 */
export function useVisitorCountry(country = ""): string {
  const [code, setCode] = useState(country);
  useEffect(() => {
    if (country) return;
    try {
      setCode(ZONE_CODES[Intl.DateTimeFormat().resolvedOptions().timeZone] ?? "");
    } catch {
      /* no time zone: no code */
    }
  }, [country]);
  return code;
}

/**
 * Monthly or Yearly, above the plan cards (Ray 2026-12-23: "i dont see annual prices"). Both prices are in the page and
 * this only picks which one shows, so with no script the cards stay as they were, by the month.
 */
export function PlanPeriod({ choice, children }: { choice: boolean; children: ReactNode }) {
  const [year, setYear] = useState(false);
  if (!choice) return <>{children}</>;
  return (
    <div className="plans-by" data-per={year ? "year" : "month"}>
      <div className="plan-choice" role="group" aria-label={tx(STICKS_PRICING.choice)}>
        {([[STICKS_PRICING.monthly, false], [STICKS_PRICING.yearly, true]] as const).map(([word, yearly]) => (
          <button key={word} type="button" aria-pressed={year === yearly} onClick={() => setYear(yearly)}>
            {tx(word)}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}

/** Widths of the price's face (Montserrat Black) in hundredths of an em, measured in a browser. */
const PRICE_WIDTHS: Readonly<Record<string, number>> = {
  0: 70, 1: 43, 2: 61, 3: 61, 4: 72, 5: 62, 6: 66, 7: 65, 8: 68, 9: 66, $: 66, "£": 69, "€": 83, ",": 30, ".": 30, " ": 30, "\u00a0": 30,
  A: 85, B: 78, C: 73, D: 83, E: 67, F: 65, G: 77, H: 81, I: 36, J: 57, K: 77, L: 62, M: 96,
  N: 81, O: 85, P: 75, Q: 85, R: 75, S: 65, T: 68, U: 78, V: 79, W: 121, X: 76, Y: 72, Z: 68,
};

/** How wide a price is, in ems: .plan-price's letter-spacing takes .03 a letter, and .02 of it is kept as room, because browsers round letters up at small sizes. */
export function priceEms(price: string): number {
  return [...price].reduce((w, c) => w + (PRICE_WIDTHS[c] ?? 90) - 1, 0) / 100;
}

/**
 * One plan's price in the visitor's currency (hub rates per country; the plan's own amount when there is none).
 * The price and its period stay on one row at every width (Ray 2026-12-22). `top` is the dearest plan's cost: when
 * that price doesn't fit its card, every card's price gets smaller by the same amount (.plan-price b).
 */
export function PlanPrice({ cost, top = cost, currency, per, rates, country = "" }: {
  cost: number; top?: number; currency: string; per: string; rates: PriceRates; country?: string;
}) {
  const code = useVisitorCountry(country);
  const local = currency === "USD" ? rates[code] : undefined;
  const shown = local ? local.currency : currency;
  const money = (usd: number) => moneyText(local ? Math.round(usd * local.fromUsd) : usd, shown);
  return (
    <p
      className="plan-price"
      style={{ "--price-ems": priceEms(money(Math.max(cost, top))).toFixed(2), "--per-room": `${per.length * 9 + 7}px` } as CSSProperties}
    >
      <b>{money(cost)}</b>
      {perGap(per)}
      <span>{per}</span>
    </p>
  );
}
