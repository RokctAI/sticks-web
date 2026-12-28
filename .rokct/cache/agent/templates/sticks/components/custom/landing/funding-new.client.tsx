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

/* The "New" line in a /funding list, where the cards that "Show more" adds start
 * (Ray 2026-12-23: "that new marker we already have in sticks chat but let it
 * disapear this will telll user new cards start here"). It looks like the
 * Sticks chat's own (_NewLine in inbox_screen.dart).
 *
 * It takes a row of its own, so the new cards start on a fresh row. It fades
 * after LINE_MS, and its row stays, or the new cards would move up under the
 * reader; the row goes when the list is opened afresh. It shows after a press
 * only, never to someone who opens or shares a longer address. */
import { useSyncExternalStore } from "react";

import { cardPart } from "@/components/custom/landing/funding-place";

/** How long the line shows once the new cards are there. Fading takes one more second (funding.css). */
const LINE_MS = 6000;

type State = "line" | "row";
/** The rows of this visit, by the first new card's id. */
const rows = new Map<string, State>();
const watchers = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

const tell = () => watchers.forEach((w) => w());
function watch(w: () => void) {
  watchers.add(w);
  return () => {
    watchers.delete(w);
  };
}

function rest() {
  for (const [id, state] of rows) if (state === "line") rows.set(id, "row");
}

/** "Show more" was pressed: the line goes to the card at this index, and any other one fades. */
export function markNew(list: string, index: number) {
  clearTimeout(timer);
  rest();
  rows.set(cardPart(list, index), "line");
  tell();
}

/** The new cards are there: the line may go in a while. */
export function newCardsAreHere() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    rest();
    tell();
  }, LINE_MS);
}

/** "Show less": this list starts again. */
export function clearNew(list: string) {
  for (const id of [...rows.keys()]) if (id.startsWith(`${list}-`)) rows.delete(id);
  tell();
}

export function FundingNew({ list, index, word }: { list: string; index: number; word: string }) {
  const id = cardPart(list, index);
  const state = useSyncExternalStore(watch, () => rows.get(id), () => undefined);
  if (!state) return null;
  return (
    <div className={`fund-new${state === "row" ? " is-gone" : ""}`} aria-hidden={state === "row" || undefined}>
      <span id={`${id}-new`}>{word}</span>
    </div>
  );
}
