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
// The three parts of a signed-in page on a computer (Ray 2027-01-01: "maybe
// introduce adjustable planes like we have in duet app or our dart app"): the
// menu, the page, and what belongs to the page. The measures and the keys are
// the Sticks app's (agent/dart sticks_workspace.dart). What somebody chose is
// kept in their own browser, apart for each person who signs in there. Pure,
// so tests/panel-panes.test.mts runs it on its own; ./pane-parts.tsx draws.

export interface Panes {
  left: number;
  right: number;
  leftOpen: boolean;
  rightOpen: boolean;
  /** The parts of the menu that somebody folded (true) or opened (false); the others stand as they come. */
  folds: Record<string, boolean>;
}

export type Side = "left" | "right";

/** As the app's: _leftMin, _leftMax, _rightMin, _rightMax and _centreMin; a browser's window is smaller than the app's, so they start narrower. */
export const WIDTHS = {
  left: { min: 220, max: 420, start: 248 },
  right: { min: 320, max: 1000, start: 340 },
  page: 420,
} as const;

/** Dragged this much past its smallest width a pane is hidden, as in the app. */
const PAST = 60;
const MOST_FOLDS = 60;

export const START: Panes = { left: WIDTHS.left.start, right: WIDTHS.right.start, leftOpen: true, rightOpen: true, folds: {} };

const within = (side: Side, width: unknown) => {
  const { min, max, start } = WIDTHS[side];
  return typeof width === "number" && Number.isFinite(width) ? Math.round(Math.min(Math.max(width, min), max)) : start;
};

/** What the browser kept, or how it starts: nothing that was changed by hand or kept by an older version breaks a page. */
export function panesFrom(saved: string | null): Panes {
  let got: Record<string, unknown> = {};
  try {
    const read = JSON.parse(saved ?? "{}");
    if (read && typeof read === "object") got = read;
  } catch {
    // not ours
  }
  const folds = got.folds && typeof got.folds === "object" ? Object.entries(got.folds).filter((e): e is [string, boolean] => typeof e[1] === "boolean") : [];
  return {
    left: within("left", got.left),
    right: within("right", got.right),
    leftOpen: got.leftOpen !== false,
    rightOpen: got.rightOpen !== false,
    folds: Object.fromEntries(folds.slice(-MOST_FOLDS)),
  };
}

/** The widest a pane can be in this window, so that the page keeps its room. `other` is what the other pane takes now. */
export const widest = (side: Side, room: number, other: number) => Math.max(WIDTHS[side].min, Math.min(WIDTHS[side].max, room - other - WIDTHS.page));

/** Where a pane ends up when its edge is dragged to this width: null hides it. */
export function draggedTo(side: Side, width: number, room: number, other: number): number | null {
  if (width < WIDTHS[side].min - PAST) return null;
  return Math.round(Math.min(Math.max(width, WIDTHS[side].min), widest(side, room, other)));
}

/** The name it is kept under: not the address itself, which has no business standing there. */
export function keyOf(email: string): string {
  let hash = 0x811c9dc5;
  for (const c of email.toLowerCase()) hash = Math.imul(hash ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return `sticks-panes-${hash.toString(36)}`;
}

/** Runs before the first paint, so that a page never comes up in one shape and jumps to another. ./panel.css reads what it sets. */
export const beforePaint = (key: string) =>
  `try{var p=JSON.parse(localStorage.getItem(${JSON.stringify(key)})||"{}"),h=document.documentElement;` +
  (["left", "right"] as const)
    .map((s) => `if(p.${s}>=${WIDTHS[s].min}&&p.${s}<=${WIDTHS[s].max})h.style.setProperty("--pane-${s}",+p.${s}+"px");if(p.${s}Open===false)h.dataset.pane${s === "left" ? "Left" : "Right"}="off";`)
    .join("") +
  `}catch(e){}`;
