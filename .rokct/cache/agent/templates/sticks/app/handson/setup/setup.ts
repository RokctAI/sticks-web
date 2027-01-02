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

// What "Set up this business" reads and asks for (Ray 2027-01-01: "i
// registered helios and i didnt pass through onboarding"; agent queue item
// 1269): the same questions, answers and suggestions as the Sticks app's page.
// The server lets only the owner in person read or answer them, and no Stick
// hears of an answer before the owner pressed Finish. An older server doesn't
// know the call, and then nothing of this shows. Server only.

import "server-only";

import { cache } from "react";

import { getRequestLocale } from "@/app/lib/i18n/server";

import { planSuggestions } from "../engine";
import { ask, type Refusal } from "../work/result";
import { canSuggest, setupOf, waitsOf, type Setup, type SetupWaits } from "./questions";

/** What every call of this page says: that it shows suggestions, and in which language it is read. */
export const shows = async () => ({ suggestions: 1, lang: await getRequestLocale() });

interface Answer {
  questions?: { key?: string; question?: string; may_suggest?: string }[];
  known?: Record<string, string>;
}

const readAll = async () => ask<Answer>("api.sticks.ready_plan_answers", await shows());

export async function readSetup(): Promise<Setup | Refusal> {
  const got = await readAll();
  return typeof got === "string" ? got : (setupOf(got) ?? "failed");
}

/** For the menu and the home; null for everybody but the owner, and on an older server. Asked once per page. */
export const setupWaits = cache(async (): Promise<SetupWaits | null> => {
  const got = await ask<object>("api.sticks.ready_plan_answers", { brief: 1 });
  return typeof got === "string" ? null : waitsOf(got);
});

export type Suggested = { setup: Setup; came: number } | { none: "enough" | "off" | "failed" };

/** Asks the Sticks server for suggestions and keeps them beside their questions, as no more than that. */
export async function suggestAnswers(): Promise<Suggested> {
  const got = await readAll();
  const setup = typeof got === "string" ? null : setupOf(got);
  if (typeof got === "string" || !setup) return { none: "failed" };
  if (!canSuggest(setup)) return { setup, came: 0 };
  const open = (got.questions ?? []).filter((q) => q.may_suggest).map((q) => ({ key: q.key, question: q.question, how: q.may_suggest }));
  const found = await planSuggestions({ open, known: got.known ?? {} });
  if (typeof found === "string") return { none: found };
  const came = Object.keys(found).length;
  if (!came) return { setup, came };
  const kept = await ask<object>("api.sticks.keep_suggested_answers", { answers: found, ...(await shows()) });
  const now = typeof kept === "string" ? null : setupOf(kept);
  return now ? { setup: now, came } : { none: "failed" };
}
