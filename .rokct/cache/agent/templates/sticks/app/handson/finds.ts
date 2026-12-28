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

// Names a tender or grant that a Stick asks about (./tender-find.ts), from the
// public list the Funding page reads. The list is large, so a page waits for it
// a few seconds at most and then goes by the buyer's number. Server only.
// Callers: ./page.tsx, ./answer/page.tsx.

import "server-only";

import { OpportunityPublicService } from "@/app/services/public/opportunities";

import { findIn, named, type Find } from "./tender-find";
import { isReference } from "./tender-words";

const WAIT_MS = 4_000;

export async function findOf(question: string): Promise<Find | null> {
  const find = findIn(question);
  if (!find || !isReference(find.title)) return find && named(find);
  const late = new Promise<[]>((done) => setTimeout(() => done([]), WAIT_MS));
  return named(find, await Promise.race([OpportunityPublicService.rows(find.kind === "grant" ? "grants" : "tenders"), late]));
}
