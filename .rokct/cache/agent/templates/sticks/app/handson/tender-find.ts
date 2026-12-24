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

// A Stick's question about a tender or grant it found ("I found a tender that
// fits you: PR00000016361, from ... It closes on 2027-01-08. Shall I take it
// on?"), taken apart so the page can say what the work is first and keep the
// buyer's number small (Ray 2026-12-23: the offer "is not good"). Pure, so
// tests/tender-find.test.mts runs it on its own. The caller hands in the public
// list's rows (./page.tsx, ./answer).

import { isReference, plainCase, workTitle } from "./tender-words";

export interface Find {
  kind: "tender" | "grant";
  /** The business it fits, or "" when the Stick said "you". */
  business: string;
  /** What the work is. */
  title: string;
  /** The buyer's reference, or "". */
  number: string;
  from: string;
  /** A date, 2027-01-08, or "". */
  closes: string;
}

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const nameOf = (row: Row) => str(row.title).replace(/^(?:Tender|Grant) Opportunity:\s*/i, "");

/** The question's parts as the Stick wrote them, or null when it asks about something else. */
export function findIn(question: string): Find | null {
  const m = /^I found a (tender|grant) that fits (.+?): ([\s\S]+)$/.exec(question.trim());
  if (!m) return null;
  let rest = m[3].replace(/\s*Shall I take it on\?$/, "").trim();
  const closes = /\. It closes on (\d{4}-\d{2}-\d{2})\.?$/.exec(rest);
  rest = closes ? rest.slice(0, closes.index) : rest.replace(/\. It\b[^.]*…$/, "").replace(/(?<!\.)\.$/, "");
  const at = rest.search(/, from (?![\s\S]*, from )/);
  return {
    kind: m[1] as Find["kind"],
    business: m[2] === "you" ? "" : m[2],
    title: at > 0 ? rest.slice(0, at) : rest,
    number: "",
    from: at > 0 ? rest.slice(at + 7) : "",
    closes: closes?.[1] ?? "",
  };
}

/** The same find by what the work is. `rows` is the public list of its kind; only a title that is a bare reference needs it. */
export function named(find: Find, rows: readonly Row[] = []): Find {
  if (!isReference(find.title)) return { ...find, title: plainCase(find.title, find.from) };
  const buyer = find.from.replace(/…$/, "");
  const row = rows.find((r) => nameOf(r) === find.title && (!buyer || str(r.institution ?? r.organization).startsWith(buyer)));
  const from = (row && str(row.institution ?? row.organization)) || find.from;
  const words = row
    ? workTitle({
        kind: find.kind,
        title: find.title,
        reference: str(row.tender_number),
        about: str(row.description) || str(row.about),
        places: `${str(row.place_required)} ${str(row.province)}`,
        issuer: from,
      })
    : { title: "", number: find.title };
  return { ...find, from, title: words.title, number: words.number || find.title };
}
