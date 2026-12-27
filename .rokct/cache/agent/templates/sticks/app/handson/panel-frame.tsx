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

// The panel's frame (see ./layout.tsx), in the look Ray saw on 2026-12-24
// ("Renders are fine"): the public pages' own header across the top without
// its buttons, the menu beside the page with its search, pictures and
// numbers, and on a phone a bar at the foot. A page that is pressed is marked
// in the menu at once and shimmers when the server takes its time (Ray
// 2026-12-23: "opening each page kinda slow", 2026-12-24: "its use is not
// smooth").

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { RiAddLine, RiGroupLine, RiSearchLine, RiServerLine, RiStore2Line } from "@remixicon/react";

import { HubTheme } from "@/components/custom/hub/hub-theme";
import { SticksHeader } from "@/components/custom/landing/sticks-landing.client";
import { tx } from "@/app/lib/i18n/phrases";

import "@/components/custom/landing/sticks-landing.css";
import "@/components/custom/sticks-theme.css";
import "./home.css";
import "./panel.css";
import { addsFor, currentPage, HOME, partsOf, PEOPLE, type PanelPage } from "./menu";
import { PanelLoading } from "./panel-loading";
import { Count, PageIcon, PanelLink, type Counts } from "./panel-look";
import { Over, SearchAnything, useSearchKey } from "./panel-search";

/** A page that answers sooner than this opens without a shimmer in between. */
const SHIMMER_MS = 90;
/** A page that never came, or that sent the person back here: the page they were on is shown again. */
const GIVE_UP_MS = 12_000;

type Sheet = "search" | "business" | "platform" | "new" | null;

export function PanelFrame({
  pages: known,
  later,
  quotesLeft,
  name,
  company,
  email,
  counts,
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
  const here = currentPage([...all, PEOPLE], onTheWay ?? path) ?? HOME.href;
  const [sheet, setSheet] = useState<Sheet>(null);
  const shut = useCallback(() => setSheet(null), []);
  useSearchKey(() => setSheet("search"));

  // Something was saved, sent or taken away: the pages kept for half a minute are thrown away, so that none shows it as it was.
  const router = useRouter();
  const done = useSearchParams()?.get("done");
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
    <PanelLink key={page.href} href={page.href} aria-current={here === page.href ? "page" : undefined}>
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
        </div>
        <div className="panel-body" style={height ? ({ "--panel-top": `${height}px` } as CSSProperties) : undefined}>
          <aside>
            <button type="button" className="panel-find" onClick={() => setSheet("search")}>
              <RiSearchLine aria-hidden="true" />
              <span>{tx("Search anything")}</span>
              <kbd aria-hidden="true">/</kbd>
            </button>
            <nav aria-label={tx("Pages")}>
              {entry(HOME)}
              {parts.map((part) => (
                <Fragment key={part.key}>
                  <p>{tx(part.label)}</p>
                  {part.pages.map(entry)}
                </Fragment>
              ))}
            </nav>
            <div className="panel-who">
              <RiStore2Line aria-hidden="true" />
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
        </div>
        <nav className="panel-bar" aria-label={tx("Pages")}>
          <PanelLink href={HOME.href} aria-current={here === HOME.href ? "page" : undefined}>
            <i>
              <PageIcon href={HOME.href} />
              <Count counts={counts} hrefs={[HOME.href]} />
            </i>
            {tx("Home")}
          </PanelLink>
          {parts.map((part) => (
            <button key={part.key} type="button" aria-current={inPart === part.key ? "page" : undefined} onClick={() => setSheet(part.key)}>
              <i>
                {part.key === "platform" ? <RiServerLine aria-hidden="true" /> : <RiGroupLine aria-hidden="true" />}
                <Count counts={counts} hrefs={part.pages.map((p) => p.href)} />
              </i>
              {tx(part.label)}
            </button>
          ))}
          <button type="button" onClick={() => setSheet("search")}>
            <i>
              <RiSearchLine aria-hidden="true" />
            </i>
            {tx("Search")}
          </button>
          {adds.length > 0 && (
            <button type="button" onClick={() => setSheet("new")}>
              <i>
                <RiAddLine aria-hidden="true" />
              </i>
              {tx("New")}
            </button>
          )}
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
