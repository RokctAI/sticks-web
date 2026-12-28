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

// A business's lists from another system (agent queue item 1082), as core's pulsar/bring_over.py gives them. Which kinds there
// are and what a column is called are the server's words.

export const HOME = "/handson/bring";
export const listHref = (name: string) => `${HOME}/${encodeURIComponent(name)}`;

/** What one press may send to the website, as base64 and with some room (work/ask.tsx has the same). A list of 2,000 is far under it. */
export const MOST_BYTES = 650_000;

export interface Brief {
  name: string;
  kind: string;
  title: string;
  file: string;
  at: string;
  state: "open" | "making" | "made";
  made: number;
  until: string | null;
  stopped: string;
}
export interface Move {
  can: boolean;
  kinds: { kind: string; title: string }[];
  lists: Brief[];
}
export interface Line {
  line: number;
  title: string;
  note: string;
  state: "new" | "double" | "wrong" | "total";
  twin: string | null;
  said: string[];
  can: boolean;
  bring: boolean;
}
export interface Brought extends Brief {
  sheet?: string;
  other_sheets?: number;
  counts?: Record<Line["state"], number>;
  bring?: number;
  seen?: string;
  more?: boolean;
  columns?: { field: string; label: string; needed: boolean; column: number | null }[];
  heads?: { column: number; head: string; sample: string }[];
  rows?: Line[];
  can_undo?: boolean;
  changed?: number;
  used?: string | null;
}
