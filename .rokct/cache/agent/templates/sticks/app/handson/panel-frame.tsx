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

// The panel's frame (see ./layout.tsx), in the Sticks app's own design (Ray
// 2027-01-01): on a computer the app's left pane beside the page, on a phone
// its floating nav, with a name only on the part that is open and a number
// only where something is new (Ray 2027-01-01, on the app's tabs: "let them be
// icon and number if not empty and only show name if you are on that tab").
// Across the top stands the public pages' own header without its buttons (Ray
// 2026-12-24). A page that is pressed is marked at once and shimmers when the
// server takes its time (Ray 2026-12-23: "opening each page kinda slow",
// 2026-12-24: "its use is not smooth"). On a computer the menu, the page and
// what belongs to the page stand beside each other, each as wide as the person
// drags it, and both sides can be hidden (./pane-parts.tsx).

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { RiAddLine, RiBriefcase4Fill, RiBriefcase4Line, RiHome5Fill, RiHome5Line, RiSearchLine, RiServerFill, RiServerLine, RiStore2Line } from "@remixicon/react";

import { HubTheme } from "@/components/custom/hub/hub-theme";
import { SticksHeader } from "@/components/custom/landing/sticks-landing.client";
import { tx } from "@/app/lib/i18n/phrases";

import "@/components/custom/landing/sticks-landing.css";
import "@/components/custom/sticks-theme.css";
import "./home.css";
import "./panel.css";
import { addsFor, currentPage, HOME, partsOf, PEOPLE, SETUP, type PanelPage } from "./menu";
import { MenuPart, MenuSticks, type MenuSpace } from "./menu-parts";
import { PaneBar, PaneEdge, PaneToggle, usePaneKeys, usePanes } from "./pane-parts";
import { PanelLoading } from "./panel-loading";
import { Count, PageIcon, PanelLink, type Counts } from "./panel-look";
import { Over, SearchAnything, useSearchKey } from "./panel-search";

/** A page that answers sooner than this opens without a shimmer in between. */
const SHIMMER_MS = 90;
/** A page that never came, or that sent the person back here: the page they were on is shown again. */
const GIVE_UP_MS = 12_000;

const PART_ICONS = { business: [RiBriefcase4Fill, RiBriefcase4Line], platform: [RiServerFill, RiServerLine] } as const;

/** The name of a part in the floating nav: seen on the open one, always said. */
const Name = ({ open, children }: { open: boolean; children: string }) => <span className={open ? undefined : "sr-only"}>{children}</span>;

/** The business's own logo in the menu's foot (Ray 2027-01-01), as erp_sdk's page gives it; the shop until it is there, and without one. */
function Mark({ fresh }: { fresh: string | null }) {
  // The logo that was just saved has an address of its own, so the browser doesn't show the one before it.
  const [v, setV] = useState(fresh);
  if (fresh && fresh !== v) setV(fresh);
  const src = `/handson/business/logo${v ? `?v=${encodeURIComponent(v)}` : ""}`;
  const [seen, setSeen] = useState("");
  const picture = useRef<HTMLImageElement>(null);
  // It may have come before the page could listen.
  useEffect(() => {
    if (picture.current?.complete && picture.current.naturalWidth) setSeen(src);
  }, [src]);
  const there = seen === src;
  return (
    <i aria-hidden="true" className={there ? "has-logo" : undefined}>
      {!there && <RiStore2Line />}
      {/* Lazy, so a phone, which doesn't show this menu, never asks for it. Unseen and not cut away until it is there: the browser doesn't fetch what is cut away. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={picture} src={src} alt="" loading="lazy" className={there ? undefined : "absolute w-px opacity-0"} onLoad={() => setSeen(src)} />
    </i>
  );
}

type Sheet = "search" | "business" | "platform" | "new" | null;

export function PanelFrame({
  pages: known,
  later,
  quotesLeft,
  name,
  company,
  email,
  counts,
  sticks,
  paneKey,
  leave,
  children,
}: {
  pages: PanelPage[];
  /** Pages that the server has to be asked about; the menu doesn't wait for them. */
  later: Promise<PanelPage[]>;
  /** How many quotes a business can still make whose plan isn't paid; null for one that pays. */
  quotesLeft: Promise<number | null>;
  /** Whose pages these are: the business's own name; "" for the people who run the platform, whose name the wordmark is. */
  name: ReactNode;
  /** The same in the menu's foot, where the company that runs the platform has its name too. */
  company: ReactNode;
  email: string;
  counts: Counts;
  /** Their Sticks by business; none while the plan isn't paid or the Sticks server is away. */
  sticks: Promise<MenuSpace[]>;
  /** The name this person's panes are kept under in the browser (./panes.ts keyOf). */
  paneKey: string;
  leave: () => Promise<void>;
  children: ReactNode;
}) {
  const path = usePathname() ?? "";
  const [more, setMore] = useState<PanelPage[]>([]);
  useEffect(() => {
    let on = true;
    void later.then((found) => on && setMore(found));
    return () => {
      on = false;
    };
  }, [later]);
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    let on = true;
    void quotesLeft.then((n) => on && setLeft(n));
    return () => {
      on = false;
    };
  }, [quotesLeft]);
  const pages = [...known, ...more];
  // The page that was pressed, until it is the one that is open.
  const [going, setGoing] = useState<{ to: string; from: string } | null>(null);
  const [slow, setSlow] = useState(false);
  // Once another page is open it is over: coming back, by Back or after a save, must not wait for the old press again.
  if (going && going.from !== path) setGoing(null);
  const onTheWay = going && going.from === path && going.to !== path ? going.to : null;
  const all = [HOME, ...pages];
  const here = currentPage([...all, PEOPLE, SETUP], onTheWay ?? path) ?? HOME.href;
  const [sheet, setSheet] = useState<Sheet>(null);
  const shut = useCallback(() => setSheet(null), []);
  useSearchKey(() => setSheet("search"));

  // Something was saved, sent or taken away: the pages kept for half a minute are thrown away, so that none shows it as it was.
  const router = useRouter();
  const query = useSearchParams();
  const done = query?.get("done");
  const logo = done?.startsWith("logo") ? query!.get("v") : null;
  useEffect(() => {
    if (done) router.refresh();
  }, [done, path, router]);

  useEffect(() => {
    if (!onTheWay) return;
    const wait = setTimeout(() => setSlow(true), SHIMMER_MS);
    const stop = setTimeout(() => setGoing(null), GIVE_UP_MS);
    return () => {
      clearTimeout(wait);
      clearTimeout(stop);
      setSlow(false);
    };
  }, [onTheWay]);

  const went = (href: string) => {
    const to = new URL(href, location.href);
    if (to.origin === location.origin && /^\/handson(\/|$)/.test(to.pathname)) setGoing({ to: to.pathname, from: path });
  };
  /** Any link to another signed-in page, in the menu or on the page itself. */
  const go = (e: MouseEvent) => {
    const link = (e.target as Element).closest("a");
    // Not for a press that opens another tab or window, or that saves a file.
    if (!link || link.target || link.hasAttribute("download") || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    went(link.href);
  };

  const hold = usePanes(paneKey);
  usePaneKeys(hold);
  const { change } = hold;
  const stick = path === HOME.href ? (query?.get("stick") ?? null) : null;
  // A Stick that is pressed opens its side, as in the app.
  useEffect(() => {
    if (stick) change({ rightOpen: true });
  }, [stick, change]);
  const beside = stick ? "Your Stick" : here === HOME.href ? "At a glance" : "Details";

  // The menu starts under the header, whose height follows the width of the window.
  const top = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  useEffect(() => {
    const bar = top.current;
    if (!bar) return;
    const seen = new ResizeObserver(() => setHeight(bar.offsetHeight));
    seen.observe(bar);
    return () => seen.disconnect();
  }, []);

  const parts = partsOf(pages);
  const adds = addsFor(pages, left);
  const entry = (page: PanelPage) => (
    <PanelLink key={page.href} href={page.href} aria-current={here === page.href && !(stick && page === HOME) ? "page" : undefined}>
      <PageIcon href={page.href} />
      <span>{tx(page.label)}</span>
      <Count counts={counts} hrefs={[page.href]} />
    </PanelLink>
  );
  const inPart = parts.find((p) => p.pages.some((page) => page.href === here))?.key;

  return (
    <HubTheme className="panel sticks-theme min-h-dvh">
      <div className="contents" onClickCapture={go}>
        <div ref={top} className="stx panel-top">
          <SticksHeader person={{ pages: all, here, name, email, leave }} />
          <PaneToggle side="left" hold={hold} />
          <PaneToggle side="right" hold={hold} />
        </div>
        <div className="panel-body" style={height ? ({ "--panel-top": `${height}px` } as CSSProperties) : undefined}>
          <aside className="panel-menu">
            <button type="button" className="panel-find" onClick={() => setSheet("search")}>
              <RiSearchLine aria-hidden="true" />
              <span>{tx("Search anything")}</span>
              <kbd aria-hidden="true">/</kbd>
            </button>
            <nav aria-label={tx("Pages")}>
              {entry(HOME)}
              <MenuSticks spaces={sticks} at={stick} hold={hold} />
              {parts.map((part) => (
                <MenuPart key={part.key} id={part.key} label={tx(part.label)} more={<Count counts={counts} hrefs={part.pages.map((p) => p.href)} />} hold={hold}>
                  {part.pages.map(entry)}
                </MenuPart>
              ))}
            </nav>
            <div className="panel-who">
              <Mark fresh={logo} />
              <p>
                <b>{company}</b>
                {email}
              </p>
            </div>
          </aside>
          <main className="min-w-0" aria-busy={!!onTheWay}>
            {onTheWay && slow && <PanelLoading />}
            <div hidden={!!onTheWay && slow}>{children}</div>
          </main>
          <PaneEdge side="left" hold={hold} />
          <PaneEdge side="right" hold={hold} />
          <PaneBar title={beside} close={() => (stick ? router.push(HOME.href, { scroll: false }) : change({ rightOpen: false }))} />
        </div>
        <nav className="panel-bar" aria-label={tx("Pages")}>
          <div>
            <PanelLink href={HOME.href} aria-current={here === HOME.href ? "page" : undefined}>
              <i>
                {here === HOME.href ? <RiHome5Fill aria-hidden="true" /> : <RiHome5Line aria-hidden="true" />}
                <Count counts={counts} hrefs={[HOME.href]} />
              </i>
              <Name open={here === HOME.href}>{tx("Home")}</Name>
            </PanelLink>
            {parts.map((part) => {
              const open = inPart === part.key;
              const [Full, Empty] = PART_ICONS[part.key];
              return (
                <button key={part.key} type="button" aria-current={open ? "page" : undefined} onClick={() => setSheet(part.key)}>
                  <i>
                    {open ? <Full aria-hidden="true" /> : <Empty aria-hidden="true" />}
                    <Count counts={counts} hrefs={part.pages.map((p) => p.href)} />
                  </i>
                  <Name open={open}>{tx(part.label)}</Name>
                </button>
              );
            })}
            {/* The round button adds something, as the app's plus does; who can add nothing has the search there. */}
            <button type="button" className={adds.length ? undefined : "is-round"} aria-label={tx("Search")} onClick={() => setSheet("search")}>
              <RiSearchLine aria-hidden="true" />
            </button>
            {adds.length > 0 && (
              <button type="button" className="is-round" aria-label={tx("New")} onClick={() => setSheet("new")}>
                <RiAddLine aria-hidden="true" />
              </button>
            )}
          </div>
        </nav>
        <SearchAnything pages={all} open={sheet === "search"} close={shut} went={went} />
        {parts.map((part) => (
          <Over key={part.key} open={sheet === part.key} close={shut} label={tx(part.label)} className="panel-over panel-sheet">
            {part.pages.map(entry)}
          </Over>
        ))}
        <Over open={sheet === "new"} close={shut} label={tx("New")} className="panel-over panel-sheet">
          {adds.map((a) => (
            <PanelLink key={a.href} href={a.href}>
              <RiAddLine aria-hidden="true" />
              <span>
                {tx(a.label)}
                {a.note && <small>{tx(a.note).replace("{n}", String(left))}</small>}
              </span>
            </PanelLink>
          ))}
        </Over>
      </div>
    </HubTheme>
  );
}
