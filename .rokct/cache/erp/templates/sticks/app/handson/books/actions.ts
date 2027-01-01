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

"use server";

// Saves a record and takes the steps on it (./form.tsx, ./steps.tsx). The
// server checks who asks, whose record it is and whether the step still fits.

import { redirect } from "next/navigation";

import { getPanel } from "../person";
import { ask } from "../work/result";
import { hrefOf, KINDS, NOT_DONE, type Book, type Kind, type Listed, type Step } from "./kinds";

export type Saved = { problem?: string };

type Answer = Partial<Book> & { problem?: string; gone?: boolean; kind?: Kind; mailed?: string | false };

async function tell(cmd: string, payload: Record<string, unknown>): Promise<Answer> {
  await getPanel(); // signed in, or on to the sign-in page
  if (!(String(payload.kind) in KINDS)) return { problem: NOT_DONE.gone };
  const out = await ask<Answer>(cmd, payload);
  return typeof out === "string" ? { problem: NOT_DONE[out === "failed" ? "unsure" : out] } : out;
}

/** The first quote or invoice gets this number. Asking twice for the same one is fine until it is used. */
async function startAt(kind: Kind, number: string | null): Promise<string | undefined> {
  if (number === null) return undefined;
  if (!number) return "Type the next number, like INV-1042.";
  return (await tell("api.erp.numbers.start", { kind, number })).problem;
}

export async function save(kind: Kind, name: string | null, values: Record<string, unknown>, number: string | null = null): Promise<Saved> {
  const refused = await startAt(kind, number);
  if (refused) return { problem: refused };
  const out = await tell("api.erp.by_hand.save", { kind, name, values });
  if (out.problem || !out.name) return { problem: out.problem ?? NOT_DONE.failed };
  redirect(`${hrefOf(kind, out.name)}?done=${name ? "saved" : "added"}`);
}

export async function take(kind: Kind, name: string, step: Step, values: Record<string, unknown> = {}, number: string | null = null): Promise<Saved> {
  const refused = step === "invoice" ? await startAt("invoices", number) : undefined;
  if (refused) return { problem: refused };
  const out = await tell("api.erp.by_hand.do", { kind, name, step, values });
  if (out.problem) return { problem: out.problem };
  if (out.gone) redirect(`${hrefOf(kind)}?done=removed`);
  if (!out.name) return { problem: NOT_DONE.failed };
  if (step === "invoice") redirect(`${hrefOf("invoices", out.name)}?done=added`);
  redirect(`${hrefOf(kind, out.name)}?done=${step === "send" && !out.mailed ? "unsent" : step}`);
}

/** What the business has whose name holds these words, for a box somebody types in. */
export async function find(kind: "customers" | "products", words: string): Promise<{ name: string; title: string; price?: number }[]> {
  await getPanel();
  const out = await ask<Listed>("api.erp.by_hand.list", { kind: kind === "products" ? "products" : "customers", search: String(words).slice(0, 140), limit: 10 });
  return typeof out === "string" ? [] : out.rows.map((r) => ({ name: r.name, title: r.title, ...(kind === "products" ? { price: r.amount } : {}) }));
}

/** The document as a PDF, for the person's own computer or phone. */
export async function pdfOf(kind: Kind, name: string): Promise<{ file: string; pdf: string } | { problem: string }> {
  const out = await tell("api.erp.by_hand.pdf", { kind, name });
  const { file, pdf } = out as { file?: string; pdf?: string };
  if (file && pdf) return { file, pdf };
  return { problem: !out.problem || out.problem === NOT_DONE.unsure ? NOT_DONE.failed : out.problem }; // a PDF changes nothing: just try again
}

/** The same as pictures for a chat, as wide as a phone: one, or a few for a long list. */
export async function picturesOf(kind: Kind, name: string): Promise<{ pictures: string[] } | { problem: string }> {
  const out = await tell("api.erp.by_hand.picture", { kind, name });
  const { pictures } = out as { pictures?: string[] };
  if (pictures?.length) return { pictures };
  return { problem: !out.problem || out.problem === NOT_DONE.unsure ? NOT_DONE.failed : out.problem };
}
