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

import { redirect } from "next/navigation";

import type { Told } from "../work/ask";
import { tell } from "../work/result";
import { HOME, listHref, type Brief } from "./lists";

/** Holds a file apart, to look over. Nothing of it is added. */
export async function handIn(kind: string, file_name: string, file: string): Promise<Told> {
  const out = await tell<Brief>("api.bring_over.read", { kind, file_name: file_name.slice(0, 200), file });
  if (out.problem || !out.name) return { problem: out.problem ?? "This didn't go through. Try again." };
  redirect(listHref(out.name));
}

export async function ourSheet(kind: string): Promise<{ problem?: string; file?: string; data?: string }> {
  return tell<{ file: string; data: string }>("api.bring_over.sheet", { kind });
}

export async function setColumn(name: string, field: string, column: number | null): Promise<Told> {
  return { problem: (await tell("api.bring_over.columns", { name, columns: { [field]: column } })).problem };
}

export async function pick(name: string, line: number, bring: boolean): Promise<Told> {
  return { problem: (await tell("api.bring_over.pick", { name, line, bring: bring ? 1 : 0 })).problem };
}

/** Adds what was on the page they looked at (`seen`), takes it all out again, or takes the file away. */
export async function take(name: string, seen: string, step: string): Promise<Told> {
  if (!["yes", "undo", "drop"].includes(step)) return { problem: "This didn't go through. Try again." };
  const cmd = { yes: "api.bring_over.yes", undo: "api.bring_over.undo", drop: "api.bring_over.drop" }[step]!;
  const out = await tell(cmd, step === "yes" ? { name, seen } : { name });
  if (out.problem) return { problem: out.problem };
  redirect(step === "drop" ? `${HOME}?done=gone` : `${listHref(name)}?done=${step}`);
}
