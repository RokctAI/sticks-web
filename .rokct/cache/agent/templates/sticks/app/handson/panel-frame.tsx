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

// The panel's frame (see ./layout.tsx): the public pages' own header across
// the top without its buttons (Ray 2026-12-23: "header should be same as when
// logout"; 2026-12-24: "I didn't mean use same buttons"), with the light/dark switch and the scrollbar that come with it, and the menu beside
// the page. On a phone the header's own menu holds the pages. A page that is
// pressed is marked in the menu and shimmers at once, before the server has answered (Ray
// 2026-12-23: "opening each page kinda slow").

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";

import { HubTheme } from "@/components/custom/hub/hub-theme";
import { SticksHeader } from "@/components/custom/landing/sticks-landing.client";
import { tx } from "@/app/lib/i18n/phrases";

import "@/components/custom/landing/sticks-landing.css";
import "@/components/custom/sticks-theme.css";
import "./home.css";
import "./panel.css";
import { currentPage, type PanelPage } from "./menu";
import { PanelLoading } from "./panel-loading";

export function PanelFrame({
  pages,
  name,
  email,
  leave,
  children,
}: {
  pages: PanelPage[];
  /** Whose pages these are: the business's own address; "" for the people who run the platform, whose name the wordmark is. */
  name: string;
  email: string;
  leave: () => Promise<void>;
  children: ReactNode;
}) {
  const path = usePathname() ?? "";
  // The page that was pressed, until it is the one that is open.
  const [going, setGoing] = useState<{ to: string; from: string } | null>(null);
  const onTheWay = going && going.from === path && going.to !== path ? going.to : null;
  const here = currentPage(pages, onTheWay ?? path) ?? "/handson";
  /** Any link to another signed-in page, in the menu or on the page itself. */
  const go = (e: MouseEvent) => {
    const link = (e.target as Element).closest("a");
    // Not for a press that opens another tab or window, or that saves a file.
    if (!link || link.target || link.hasAttribute("download") || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const to = new URL(link.href);
    if (to.origin === location.origin && /^\/handson(\/|$)/.test(to.pathname)) setGoing({ to: to.pathname, from: path });
  };
  const all = [{ href: "/handson", label: "Home" }, ...pages];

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

  return (
    <HubTheme className="panel sticks-theme min-h-dvh">
      <div className="contents" onClickCapture={go}>
        <div ref={top} className="stx panel-top">
          <SticksHeader person={{ pages: all, here, name, email, leave }} />
        </div>
        <div className="panel-body" style={height ? ({ "--panel-top": `${height}px` } as CSSProperties) : undefined}>
          <aside>
            {name && <b className="panel-name">{name}</b>}
            <nav>
              {all.map((page) => (
                <Link key={page.href} href={page.href} aria-current={here === page.href ? "page" : undefined}>
                  {tx(page.label)}
                </Link>
              ))}
            </nav>
            <p className="hub-muted">{email}</p>
          </aside>
          <main className="min-w-0">
            {onTheWay && <PanelLoading />}
            <div hidden={!!onTheWay}>{children}</div>
          </main>
        </div>
      </div>
    </HubTheme>
  );
}
