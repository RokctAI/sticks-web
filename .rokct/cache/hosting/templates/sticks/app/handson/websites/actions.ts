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

import type { Told, Values } from "../work/ask";
import { tell } from "../work/result";

export async function add({ domain }: Values): Promise<Told> {
  const out = await tell("api.hosting.sites.add", { domain });
  if (out.problem) return { problem: out.problem };
  redirect("/handson/websites?done=added");
}

/** Off the list; the website itself stays as it is. */
export async function take(name: string): Promise<Told> {
  const out = await tell("api.hosting.sites.remove", { name });
  if (out.problem) return { problem: out.problem };
  redirect("/handson/websites?done=gone");
}
