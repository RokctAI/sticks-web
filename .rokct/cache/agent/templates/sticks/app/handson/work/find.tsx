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

// The search box over a list, and for documents the ways to narrow it. Both
// live in the address, so Back works. The list follows while a person types;
// the page itself stays where it is.

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  RiAlarmWarningLine, RiCalculatorLine, RiChat3Line, RiCheckboxCircleLine, RiDraftLine, RiEyeLine, RiFileDamageLine, RiFileCopyLine, RiListUnordered, RiMoneyDollarCircleLine, RiSearchLine, RiSparkling2Line,
  RiTimeLine, RiZzzLine, type RemixiconComponentType,
} from "@remixicon/react";

import { tx } from "@/app/lib/i18n/phrases";

import { PanelLink } from "../panel-look";

/** The picture of each way to narrow a list, by the word it has in the address. One without a picture keeps its name on every screen. */
const ICONS: Record<string, RemixiconComponentType> = {
  "": RiListUnordered,
  all: RiListUnordered,
  seen: RiEyeLine,
  draft: RiDraftLine,
  open: RiTimeLine,
  unpaid: RiMoneyDollarCircleLine,
  late: RiAlarmWarningLine,
  paid: RiCheckboxCircleLine,
  done: RiCheckboxCircleLine,
  solved: RiCheckboxCircleLine,
  new: RiSparkling2Line,
  talking: RiChat3Line,
  later: RiZzzLine,
  double: RiFileCopyLine,
  wrong: RiFileDamageLine,
  total: RiCalculatorLine,
};

/** The name of a tab: on a phone it shows on the open one only. */
export function TabName({ show, label, count }: { show: string; label: string; count?: number }) {
  const Icon = ICONS[show];
  return (
    <>
      {Icon && <Icon aria-hidden="true" />}
      <span className="work-tab-name">{tx(label)}</span>
      {!!count && <em>{count > 99 ? "99+" : count}</em>}
    </>
  );
}

/** A list is asked for once a person stops typing this long. */
const PAUSE_MS = 250;

/** The box somebody is writing in. A list may draw its box anew for each search; the words and the cursor stay. */
let writing: { path: string; words: string } | null = null;

/** Without `search` only the ways to narrow it are there: the list can't be searched. */
export function WorkFind({ path, search, tabs, show = "" }: { path: string; search?: string; tabs?: { show: string; label: string; count?: number }[]; show?: string }) {
  const router = useRouter();
  const here = usePathname();
  const [typed, setTyped] = useState(() => (writing?.path === path ? writing.words : search ?? ""));
  const box = useRef<HTMLInputElement>(null);
  const [busy, start] = useTransition();
  const asked = useRef(search ?? "");
  const at = (to: string, words: string) => {
    const q = new URLSearchParams({ ...(to ? { show: to } : {}), ...(words ? { search: words } : {}) }).toString();
    return q ? `${path}?${q}` : path;
  };
  const look = (words: string) => {
    if (search === undefined || words === asked.current || here !== path) return;
    asked.current = words;
    start(() => router.replace(at(show, words), { scroll: false }));
  };
  useEffect(() => {
    if (writing?.path === path) box.current?.focus();
  }, [path]);
  useEffect(() => {
    const wait = setTimeout(() => look(typed.trim()), PAUSE_MS);
    return () => clearTimeout(wait);
  });
  return (
    <div className="work-find">
      {tabs && (
        <nav className="work-tabs" aria-label={tx("Show")}>
          {tabs.map((t) => (
            <PanelLink key={t.show} href={at(t.show, typed.trim())} scroll={false} aria-current={t.show === show ? "true" : undefined}>
              <TabName {...t} />
            </PanelLink>
          ))}
        </nav>
      )}
      {search !== undefined && <form
        action={path}
        role="search"
        className={busy ? "work-search is-busy" : "work-search"}
        onSubmit={(e) => {
          e.preventDefault();
          look(typed.trim());
        }}
      >
        <RiSearchLine aria-hidden="true" />
        <input
          ref={box}
          type="search"
          name="search"
          value={typed}
          onChange={(e) => {
            writing = { path, words: e.target.value };
            setTyped(e.target.value);
          }}
          onBlur={(e) => {
            const at = e.currentTarget;
            setTimeout(() => {
              if (at.isConnected) writing = null;
            });
          }}
          placeholder={tx("Search")}
          aria-label={tx("Search")}
          autoComplete="off"
          className="hub-input"
        />
        {show && <input type="hidden" name="show" value={show} />}
      </form>}
    </div>
  );
}
