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

// The panel's frame (see ./layout.tsx): a header across the top, the menu
// beside the page (on a phone, behind the Menu button).

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { RiCloseLine, RiMenuLine } from "@remixicon/react";

import { LanguageToggle } from "@/components/custom/language-toggle";
import { HubTheme } from "@/components/custom/hub/hub-theme";
import { tx } from "@/app/lib/i18n/phrases";

import "@/components/custom/sticks-theme.css";
import "./panel.css";
import { currentPage, type PanelPage } from "./menu";

export function PanelFrame({
  pages,
  name,
  email,
  leave,
  children,
}: {
  pages: PanelPage[];
  name: string;
  email: string;
  leave: () => Promise<void>;
  children: ReactNode;
}) {
  const path = usePathname() ?? "";
  const [open, setOpen] = useState(false);
  const here = currentPage(pages, path) ?? "/handson";

  const entry = (href: string, label: string) => (
    <Link
      key={href}
      href={href}
      onClick={() => setOpen(false)}
      aria-current={here === href ? "page" : undefined}
      className={`rounded-xl px-4 py-3 font-semibold ${
        here === href ? "bg-[var(--ink)] text-[var(--paper)]" : "hover:bg-[var(--line)]"
      }`}
    >
      {tx(label)}
    </Link>
  );

  const signOut = (
    <form action={leave}>
      <button type="submit" className="whitespace-nowrap py-2 text-sm font-bold underline underline-offset-4">
        {tx("Sign out")}
      </button>
    </form>
  );

  return (
    <HubTheme className="panel sticks-theme min-h-dvh">
      {/* The header is there at every width: whose panel this is, the language, who is signed in. */}
      <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-[var(--line)] bg-[var(--card)] px-4 md:px-6">
        <Link href="/handson" className="flex min-w-0 flex-1 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/sticks-icon.svg" width={32} height={32} alt="" />
          <span className="truncate text-lg font-bold [font-family:var(--display)]">{name}</span>
        </Link>
        {/* English unless the person picked Afrikaans; here they can change back. On a phone it is in the menu. */}
        <LanguageToggle className="hidden shrink-0 border-[var(--line)] md:inline-flex" />
        <span className="hub-muted hidden max-w-[240px] truncate text-sm md:block">{email}</span>
        <div className="hidden md:block">{signOut}</div>
        <button
          type="button"
          className="-mr-2 grid h-11 w-11 shrink-0 place-items-center md:hidden"
          aria-expanded={open}
          aria-controls="panel-menu"
          aria-label={tx(open ? "Close menu" : "Open menu")}
          onClick={() => setOpen(!open)}
        >
          {open ? <RiCloseLine className="h-6 w-6" /> : <RiMenuLine className="h-6 w-6" />}
        </button>
      </header>
      <div className="md:grid md:grid-cols-[240px_minmax(0,1fr)]">
        <aside
          id="panel-menu"
          className={`${open ? "flex" : "hidden"} fixed inset-x-0 bottom-0 top-16 z-30 flex-col overflow-y-auto border-[var(--line)] bg-[var(--card)] px-3 py-4 md:sticky md:bottom-auto md:flex md:h-[calc(100dvh-4rem)] md:border-r`}
        >
          <nav className="flex flex-1 flex-col gap-1">
            {entry("/handson", "Home")}
            {pages.map((page) => entry(page.href, page.label))}
          </nav>
          <LanguageToggle className="mx-4 my-4 self-start border-[var(--line)] md:hidden" />
          <div className="flex items-center gap-3 border-t border-[var(--line)] px-4 pt-4 md:hidden">
            <span className="hub-muted min-w-0 flex-1 truncate text-sm">{email}</span>
            {signOut}
          </div>
        </aside>
        <main className="min-w-0">{children}</main>
      </div>
    </HubTheme>
  );
}
