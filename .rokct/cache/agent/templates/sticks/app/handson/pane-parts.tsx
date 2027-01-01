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

// The edges between the parts of a signed-in page, and the buttons that hide a
// side and bring it back (Ray 2027-01-01: "with hide side bars?"). An edge is
// dragged, or moved with the arrow keys; pressed twice it goes back to where it
// started. ./panes.ts holds the measures, ./panel.css the places.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { RiCloseLine, RiSideBarFill, RiSideBarLine } from "@remixicon/react";

import { tx } from "@/app/lib/i18n/phrases";

import { draggedTo, panesFrom, START, widest, WIDTHS, type Panes, type Side } from "./panes";

const STEP = 16;
/** What the page has beside it: its figures, a record's steps, the open error. */
export const BESIDE = "main :is(.pane-side,.work-side)";

const openOf = { left: "leftOpen", right: "rightOpen" } as const;
const flagOf = { left: "paneLeft", right: "paneRight" } as const;

function show(panes: Panes) {
  const root = document.documentElement;
  for (const side of ["left", "right"] as const) {
    root.style.setProperty(`--pane-${side}`, `${panes[side]}px`);
    if (panes[openOf[side]]) delete root.dataset[flagOf[side]];
    else root.dataset[flagOf[side]] = "off";
  }
}

export interface PaneHold {
  panes: Panes;
  change: (next: Partial<Panes>) => void;
}

/** The panes as this person left them in this browser. */
export function usePanes(key: string): PaneHold {
  const [panes, setPanes] = useState<Panes>(START);
  const now = useRef(panes);
  useLayoutEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(key);
    } catch {
      // a browser that keeps nothing: the panes work, and start afresh each time
    }
    now.current = panesFrom(saved);
    show(now.current);
    setPanes(now.current);
  }, [key]);
  const change = useCallback(
    (next: Partial<Panes>) => {
      now.current = { ...now.current, ...next };
      show(now.current);
      setPanes(now.current);
      try {
        localStorage.setItem(key, JSON.stringify(now.current));
      } catch {
        // as above
      }
    },
    [key],
  );
  return { panes, change };
}

/** Ctrl or Cmd with B the menu, with J the side: the app's own keys. */
export function usePaneKeys({ panes, change }: PaneHold) {
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || document.querySelector("dialog[open]")) return;
      const side = { b: "left", j: "right" }[e.key.toLowerCase()] as Side | undefined;
      if (!side || !document.querySelector(`.pane-toggle.is-${side}`)?.checkVisibility()) return;
      e.preventDefault();
      change({ [openOf[side]]: !panes[openOf[side]] });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [panes, change]);
}

const EDGE = { left: "Width of the menu", right: "Width of the side" } as const;
const WORDS = { left: ["Hide the menu", "Show the menu"], right: ["Hide the side", "Show the side"] } as const;

/** In the top line, always in the same place. */
export function PaneToggle({ side, hold: { panes, change } }: { side: Side; hold: PaneHold }) {
  const open = panes[openOf[side]];
  const words = tx(WORDS[side][open ? 0 : 1]);
  const Icon = open ? RiSideBarFill : RiSideBarLine;
  return (
    <button
      type="button"
      className={`pane-toggle is-${side}`}
      aria-label={words}
      aria-expanded={open}
      title={`${words} (Ctrl ${side === "left" ? "B" : "J"})`}
      onClick={() => change({ [openOf[side]]: !open })}
    >
      <Icon aria-hidden="true" />
    </button>
  );
}

/** The edge of a pane. */
export function PaneEdge({ side, hold: { panes, change } }: { side: Side; hold: PaneHold }) {
  const edge = useRef<HTMLDivElement>(null);
  const from = useRef<{ x: number; width: number } | null>(null);
  const [room, setRoom] = useState(0);
  useEffect(() => {
    const read = () => setRoom(document.documentElement.clientWidth);
    read();
    addEventListener("resize", read);
    return () => removeEventListener("resize", read);
  }, []);
  const taken = () => {
    const other = side === "left" ? "right" : "left";
    return panes[openOf[other]] && (other === "left" || document.querySelector(BESIDE)) ? panes[other] : 0;
  };
  /** A window that is smaller than when the width was chosen shows less of it; an edge moves from where it stands. */
  const stands = () => {
    const at = edge.current!.getBoundingClientRect(), middle = at.left + at.width / 2;
    return side === "left" ? middle : document.documentElement.clientWidth - middle;
  };
  const to = (width: number) => {
    const next = draggedTo(side, width, document.documentElement.clientWidth, taken());
    if (next === null) {
      from.current = null;
      change({ [openOf[side]]: false });
    } else change({ [side]: next });
  };
  const way = side === "left" ? 1 : -1;
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text is marked on the way
    edge.current!.setPointerCapture(e.pointerId);
    from.current = { x: e.clientX, width: stands() };
  };
  const move = (e: PointerEvent) => {
    if (from.current) to(from.current.width + way * (e.clientX - from.current.x));
  };
  const up = () => {
    from.current = null;
  };
  const key = (e: KeyboardEvent) => {
    const { min, max } = WIDTHS[side];
    const next = { ArrowRight: stands() + way * STEP, ArrowLeft: stands() - way * STEP, Home: min, End: max }[e.key];
    if (next === undefined && e.key !== "Enter") return;
    e.preventDefault();
    if (next === undefined) change({ [side]: WIDTHS[side].start });
    else to(Math.max(next, min));
  };
  return (
    <div
      ref={edge}
      role="separator"
      tabIndex={0}
      className={`pane-edge is-${side}`}
      aria-orientation="vertical"
      aria-label={tx(EDGE[side])}
      aria-valuemin={WIDTHS[side].min}
      aria-valuemax={room ? widest(side, room, 0) : WIDTHS[side].max}
      aria-valuenow={panes[side]}
      title={tx("Drag to make it wider or narrower. Double click puts it back.")}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onDoubleClick={() => change({ [side]: WIDTHS[side].start })}
      onKeyDown={key}
    />
  );
}

/** The line on top of the side: what stands in it, and a cross that closes it. */
export function PaneBar({ title, close }: { title: string; close: () => void }) {
  return (
    <div className="pane-bar">
      <p>{tx(title)}</p>
      <button type="button" aria-label={tx("Close")} onClick={close}>
        <RiCloseLine aria-hidden="true" />
      </button>
    </div>
  );
}
