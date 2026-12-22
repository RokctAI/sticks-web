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
 * Why it jumped: /funding is drawn by two routes behind one address (see
 * funding-list.tsx). Next first expects the one it knows, the server answers
 * with the other, and Next then asks again and scrolls to the address's #part
 * or the top of the page, whatever scroll={false} says (its
 * server-patch-reducer, 16.1). So each time this list is drawn after a press,
 * the place is read before Next scrolls and put back right after, before
 * anything is painted.
 *
 * Both are plain links, so they work without a script: that visit lands where
 * the new cards start. If the browser has to load the whole page after all,
 * the place is found again. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useTransition } from "react";

import { type FundingPlace, arrived, fresh, placeHere, withoutPart } from "@/components/custom/landing/funding-place";
import { ShimmerMark } from "@/components/ui/loading-shapes";

const KEY = "funding-place";
/** The last press on this page, and whether its cards have been put in place. */
let kept: { place: FundingPlace; done: boolean } | null = null;

function keep(place: FundingPlace) {
  kept = { place, done: false };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(place));
  } catch {
    // No storage: the place is still kept for a move in place.
  }
}

/** The place from before a full page load, once. */
function stored(): FundingPlace | null {
  try {
    const place = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as FundingPlace | null;
    return place && fresh(place, Date.now()) ? place : null;
  } catch {
    return null;
  }
}

function forget() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was stored.
  }
}

const cardsOf = (list: string) => Array.from(document.querySelectorAll<HTMLElement>(`#${list} .fund-card`));
const rowOf = (list: string) => document.querySelector<HTMLElement>(`#${list} .fund-more`);
const held = (place: FundingPlace) => (place.card === null ? rowOf(place.list) : (cardsOf(place.list)[place.card] ?? null));
const topOf = (e: HTMLElement) => e.getBoundingClientRect().top;

type Move = { href: string; label: string };

export function FundingMore({ list, count, more, less }: { list: string; count: number; more: Move | null; less: Move | null }) {
  const router = useRouter();
  const [waiting, start] = useTransition();
  const pressed = useRef<"more" | "less">("more");

  // Every time the list is drawn, not once: Next draws it a second time when it asks again.
  useLayoutEffect(() => {
    const reloaded = kept === null;
    const place = placeHere(kept ? kept.place : stored(), list, window.location.pathname + window.location.search);
    const now = place && held(place);
    if (!place || !now) return;
    const first = !kept?.done && arrived(place, count);
    // The place at the press, where the page itself can't tell any more: after a full load, or with the held row moved up.
    const y = first && (reloaded || place.card === null) ? place.y : topOf(now);
    if (first) {
      kept = { place, done: true };
      forget();
    }
    // Next scrolls later in this same step, so this waits for its end. The browser paints after both.
    queueMicrotask(() => {
      const e = held(place);
      if (!e) return;
      window.scrollBy({ top: topOf(e) - y, behavior: "instant" });
      if (!first) return;
      // The keyboard goes on from here too, not from the top of the page.
      const next = place.card === null ? rowOf(list) : cardsOf(list)[place.card + 1];
      next?.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
    });
    // A shared or reopened address still opens at this list.
    if (!window.location.hash) window.history.replaceState(window.history.state, "", `${place.to}#${list}`);
  });

  const move = (to: Move, which: "more" | "less") => (e: { preventDefault: () => void }) => {
    e.preventDefault();
    if (waiting) return;
    const place: FundingPlace = { list, to: withoutPart(to.href), card: which === "more" ? count - 1 : null, from: count, y: 0, at: Date.now() };
    const now = held(place);
    if (now) keep({ ...place, y: topOf(now) });
    pressed.current = which;
    start(() => router.push(place.to, { scroll: false }));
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
    <div className="fund-more">
      {more ? button(more, "more") : null}
      {less ? button(less, "less") : null}
    </div>
  );
}
