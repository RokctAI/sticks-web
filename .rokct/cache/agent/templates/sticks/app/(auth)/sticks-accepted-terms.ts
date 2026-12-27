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

// Which texts somebody accepts who presses "Create account" (agent queue
// item 1098). The form says beside that button that they accept the Terms
// and the Privacy policy, with links to them, and the terms take the
// agreement on customers' data in. The hub writes down what this names, and
// when: "data-agreement 2026-12-26, privacy 2026-12-26, terms 2026-12-26".
//
// Read on the server when the form comes in, from the very texts that
// /legal shows then (`data/legal/`, put in at build time), never from the
// browser. Each text has its day in its first line: "Version of 26 December
// 2026." A text that changes gets a new day (.rokct/notes/sticks-legal-texts.md).

import { hasSiteData, readSiteData } from "@/lib/site-data/read-site-data";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The day in a text's own "Version of 26 December 2026." as 2026-12-26, or null. */
export function versionDay(markdown: string): string | null {
  const [, day, name, year] = /^\s*Version of (\d{1,2}) ([A-Z][a-z]+) (\d{4})\./m.exec(markdown) ?? [];
  const month = MONTHS.indexOf(name ?? "") + 1;
  return month ? `${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}` : null;
}

/** Every text by name with its day, for the hub; "" when the site has none, so that nothing untrue is written down. */
export function namedTexts(texts: Record<string, { markdown: string }>): string {
  const names = Object.keys(texts).sort();
  const days = names.map((name) => versionDay(texts[name].markdown));
  if (!names.includes("terms") || days.includes(null)) {
    console.error("Sign-up: the legal texts have no terms or no day, so the hub can't write down what was accepted");
    return "";
  }
  return names.map((name, i) => `${name} ${days[i]}`).join(", ");
}

export function acceptedTerms(): string {
  return namedTexts((hasSiteData("legal") && readSiteData("legal")) || {});
}
