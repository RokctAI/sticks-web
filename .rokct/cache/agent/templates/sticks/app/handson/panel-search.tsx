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

// "Search anything" in the signed-in frame, and the sheets that come up from
// the bottom of a phone. The search opens with a press, "/" or Ctrl K. It
// finds pages and new things by their name, and looks for the typed words in
// the business's lists.

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { RiAddLine, RiSearchLine } from "@remixicon/react";

import { tx } from "@/app/lib/i18n/phrases";

import { hitsFor, type Hit, type PanelPage } from "./menu";
import { PageIcon, PanelLink } from "./panel-look";

/** A window over the page. Escape, a press beside it and any link in it close it. */
export function Over({ open, close, label, className, children }: { open: boolean; close: () => void; label: string; className: string; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const at = box.current;
    if (!at) return;
    if (open && !at.open) at.showModal();
    if (!open && at.open) at.close();
  }, [open]);
  return (
    <dialog
      ref={box}
      aria-label={label}
      className={className}
      onClose={close}
      onClick={(e) => {
        if (e.target === box.current || (e.target as Element).closest("a")) close();
      }}
    >
      {open && <div>{children}</div>}
    </dialog>
  );
}

const typing = (at: EventTarget | null) => at instanceof HTMLElement && (at.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName));

/** Opens the search with "/" or Ctrl K, but not while somebody writes in a box. */
export function useSearchKey(open: () => void) {
  const go = useRef(open);
  useEffect(() => {
    go.current = open;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const both = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      if (!both && (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || typing(e.target))) return;
      e.preventDefault();
      go.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
}

const wordsOf = (hit: Hit, typed: string) => (hit.kind === "find" ? tx("Look for “{words}” in {list}").replace("{words}", typed.trim()).replace("{list}", hit.label) : hit.label);

export function SearchAnything({ pages, open, close, went }: { pages: PanelPage[]; open: boolean; close: () => void; went: (href: string) => void }) {
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [at, setAt] = useState(0);
  const hits = hitsFor(pages, typed, tx);
  const shut = () => {
    setTyped("");
    setAt(0);
    close();
  };
  return (
    <Over open={open} close={shut} label={tx("Search anything")} className="panel-over panel-finder">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const hit = hits[at];
          if (!hit) return;
          went(hit.href);
          router.push(hit.href);
          shut();
        }}
      >
        <RiSearchLine aria-hidden="true" />
        <input
          autoFocus
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            setAt(0);
          }}
          onKeyDown={(e) => {
            const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
            if (!step || !hits.length) return;
            e.preventDefault();
            setAt((at + step + hits.length) % hits.length);
          }}
          placeholder={tx("Search anything")}
          aria-label={tx("Search anything")}
          autoComplete="off"
        />
      </form>
      <ul>
        {hits.map((hit, i) => (
          <li key={hit.kind + hit.href}>
            <PanelLink href={hit.href} className={i === at ? "is-at" : undefined}>
              {hit.kind === "page" ? <PageIcon href={hit.href} /> : hit.kind === "add" ? <RiAddLine aria-hidden="true" /> : <RiSearchLine aria-hidden="true" />}
              <span>{wordsOf(hit, typed)}</span>
            </PanelLink>
          </li>
        ))}
        {!hits.length && <li className="hub-muted">{tx("Nothing here fits that.")}</li>}
      </ul>
    </Over>
  );
}
