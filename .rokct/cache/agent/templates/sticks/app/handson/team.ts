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

// The Sticks of the person who signed in, as the Sticks app shows them on its
// home (Ray 2027-01-01: "I think it should use design language of sticks
// app"): what the Sticks server's own team list says, read the way the app
// reads it (agent/dart remote_stick_data.dart `_stick`, `_ended`, `_spacesOf`,
// chief_of_staff.dart `mostSenior`). Pure, so tests/panel-team.test.mts runs it
// on its own; ./engine.ts fetches, ./page.tsx draws.

/** A Stick in the server's team list (`bots/list`). */
export interface Bot {
  id: string;
  name?: string;
  /** The job on the first line; then what it is for and its pronouns. */
  description?: string | null;
  color?: string | null;
  status?: string;
  threadStatus?: string;
  archivedAt?: string | null;
  /** The start of its latest message. */
  preview?: string | null;
  createdAt?: string;
  parentBotId?: string | null;
  unread?: boolean;
}

/** How the last job of a Stick ended (`/internal/last-results`). */
export interface LastResult {
  id: string;
  text: string;
  at: string;
  failed: boolean;
}

export type StickState = "working" | "waiting" | "done" | "failed" | "resting";

export interface TeamStick {
  id: string;
  name: string;
  role: string;
  color: string | null;
  pronouns: "he" | "she" | null;
  v2: boolean;
  state: StickState;
  /** What it is doing, or what it finished last. */
  line: string;
  /** When that ended. */
  at: string | null;
  unread: boolean;
}

/** One space of a business with its Sticks; the hub's own stands first. */
export interface Team {
  id: string;
  name: string;
  hub: boolean;
  sticks: TeamStick[];
}

const WORKING = ["running", "leased", "working", "busy"];
const WAITS = ["waiting", "waiting_input", "waiting_takeover", "needs_input", "blocked"];

const CHIEF = "chief of staff";
const roleOf = (bot: Bot) => (bot.description ?? "").trim().split("\n")[0].replace(/\s*\((?:he|she)\s*\/\s*(?:him|her)\)/gi, "").trim();

function pronounsOf(text: string): "he" | "she" | null {
  const he = /\bhe\s*\/\s*him\b/i.test(text);
  return he === /\bshe\s*\/\s*her\b/i.test(text) ? null : he ? "he" : "she";
}

/** A message's start as one plain line: no chat marks, and no block that only the app can draw (the brief's weather). */
export const plainLine = (text: string) =>
  text.replace(/```[\s\S]*?(?:```|$)/g, " ").replace(/\*\*|__|`/g, "").replace(/^\s*(?:#+|[-*])\s+/gm, "").replace(/\s+/g, " ").trim();

/** The team as the app's home shows it. `results` and `v2` are null where the server didn't say. */
export function teamOf(bots: readonly Bot[], results: readonly LastResult[] | null, v2: ReadonlySet<string> | null): TeamStick[] {
  return bots
    .filter((bot) => !bot.archivedAt)
    .map((bot) => {
      const said = bot.threadStatus ?? bot.status ?? "";
      const role = roleOf(bot), line = plainLine(bot.preview ?? "");
      const last = results?.find((r) => r.id === bot.id);
      // What a person asked in a chat has no title: its result is the start of the reply.
      const text = last && (last.text || (last.failed ? "" : line));
      const base = {
        id: bot.id,
        name: bot.name || bot.id,
        role,
        color: bot.color ?? null,
        pronouns: pronounsOf(bot.description ?? ""),
        // A chief of staff has its v2 look from its first day, unless another Stick made it.
        v2: !!v2?.has(bot.id) || (!bot.parentBotId && /^(?:senior )?chief of staff/i.test(role)),
        unread: bot.unread === true,
      };
      if (WORKING.includes(said)) return { ...base, state: "working" as const, line, at: null };
      if (WAITS.includes(said)) return { ...base, state: "waiting" as const, line, at: null };
      if (last?.failed) return { ...base, state: "failed" as const, line: text || line, at: last.at };
      if (last && text) return { ...base, state: "done" as const, line: text, at: last.at };
      return { ...base, state: "resting" as const, line: results ? "" : line, at: null };
    });
}

/** The most senior Stick, always open on top: the senior chief of staff, then the chief of staff, then the first one the owner made. */
export function mostSenior(bots: readonly Bot[]): string | null {
  const here = bots.filter((bot) => !bot.archivedAt);
  const made = here.filter((bot) => !bot.parentBotId);
  const among = made.length ? made : here;
  const starts = (words: string) => among.find((bot) => roleOf(bot).toLowerCase().startsWith(words));
  const chief = starts(`senior ${CHIEF}`) ?? starts(CHIEF);
  return (chief ?? [...among].sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""))[0])?.id ?? null;
}
