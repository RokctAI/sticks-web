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

// The answers a question takes, in the order and the words that its buttons
// have, on the home and on the page where it is answered.

import { tx } from "@/app/lib/i18n/phrases";

import type { AskCard } from "../engine";

/** find: the question is a tender or grant, which a person takes on or leaves. */
export function optionsOf(card: AskCard, find = false): { id: string; label: string; main: boolean }[] {
  // A website a Stick wants to open: the same three answers as in the app.
  const labels: Record<string, string> = card.site
    ? { always: tx("Allow {site}").replace("{site}", card.site), allow: tx("Just this once"), deny: tx("No") }
    : find
      ? { accept: tx("Take it on"), decline: tx("Decline") }
      : {};
  const list = card.options.map((o) => ({ id: o.id, label: labels[o.id] ?? o.label }));
  if (card.site) list.sort((a, b) => Object.keys(labels).indexOf(a.id) - Object.keys(labels).indexOf(b.id));
  // "Leave it" is never the marked answer.
  return list.map((o, i) => ({ ...o, main: i === 0 && o.id !== "leave" }));
}
