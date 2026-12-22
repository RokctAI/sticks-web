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

/* "Show more" and "Show less" under a /funding list. The page stays where the
 * person pressed: after "Show more" the cards they were looking at don't move
 * and the new ones follow; after "Show less" the buttons stay under the
 * finger, with this list's first cards above them (Ray 2026-12-22: "if they
 * come below why it takes me to top of the list?").
 *
 * Both are plain links, so they work without a script: that visit lands where
 * the new cards start. With a script the move happens in place, and if the
 * browser has to load the whole page after all, the place is found again. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useTransition } from "react";

import { type FundingPlace, placeHere, withoutPart } from "@/components/custom/landing/funding-place";
import { ShimmerMark } from "@/components/ui/loading-shapes";

const KEY = "funding-place";
let kept: FundingPlace | null = null;

function keep(place: FundingPlace) {
  kept = place;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(place));
  } catch {
    // No storage: the place is still kept for a move in place.
  }
}

function read(): FundingPlace | null {
  if (kept) return kept;
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "null") as FundingPlace | null;
  } catch {
    return null;
  }
}

function forget() {
  kept = null;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was stored.
  }
}

const cardsOf = (list: string) => Array.from(document.querySelectorAll<HTMLElement>(`#${list} .fund-card`));

type Move = { href: string; label: string };

export function FundingMore({ list, count, more, less }: { list: string; count: number; more: Move | null; less: Move | null }) {
  const router = useRouter();
  const row = useRef<HTMLDivElement>(null);
  const [waiting, start] = useTransition();
  const pressed = useRef<"more" | "less">("more");

  useLayoutEffect(() => {
    const place = placeHere(read(), list, window.location.pathname + window.location.search, Date.now());
    if (!place) return;
    forget();
    const all = cardsOf(list);
    const held = place.card === null ? row.current : all[place.card];
    if (!held) return;
    window.scrollBy({ top: held.getBoundingClientRect().top - place.y, behavior: "instant" });
    // The keyboard goes on from here too, not from the top of the page.
    const next = place.card === null ? row.current : all[place.card + 1];
    next?.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
    // A shared or reopened address still opens at this list.
    window.history.replaceState(window.history.state, "", `${place.to}#${list}`);
  }, [list, count]);

  const move = (to: Move, which: "more" | "less") => (e: { preventDefault: () => void }) => {
    e.preventDefault();
    if (waiting) return;
    const card = which === "more" ? count - 1 : null;
    const held = card === null ? row.current : cardsOf(list)[card];
    const href = withoutPart(to.href);
    if (held) keep({ list, to: href, card, y: held.getBoundingClientRect().top, at: Date.now() });
    pressed.current = which;
    start(() => router.push(href, { scroll: false }));
  };

  const button = (to: Move, which: "more" | "less") => {
    const busy = waiting && pressed.current === which;
    return (
      <Link className="btn btn-line btn-sm fund-move" href={to.href} scroll={false} onNavigate={move(to, which)} aria-busy={busy || undefined}>
        <span>{to.label}</span>
        {busy ? <ShimmerMark className="fund-wait" /> : null}
      </Link>
    );
  };

  return (
    <div className="fund-more" ref={row}>
      {more ? button(more, "more") : null}
      {less ? button(less, "less") : null}
    </div>
  );
}
