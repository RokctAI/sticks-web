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

// Looks for suggested answers (../setup.ts). A route and not a server action:
// it can take most of a minute, and a page sends its actions one after the
// other, so the owner's own answers would wait behind it.

import { NextResponse } from "next/server";

import { auth } from "@/app/(auth)/auth";

import { suggestAnswers } from "../setup";

export const maxDuration = 60;

export async function POST(request: Request) {
  // Only from our own page: each round is one of the few a business has in a day.
  const json = request.headers.get("content-type") === "application/json"; // no other site can send that without asking first
  if (!json || (request.headers.get("sec-fetch-site") ?? "same-origin") !== "same-origin") return new NextResponse(null, { status: 403 });
  if (!(await auth())?.user) return new NextResponse(null, { status: 401 });
  return NextResponse.json(await suggestAnswers(), { headers: { "cache-control": "private, no-store" } });
}
