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

// GET /download/chrome: the extension's page in the Chrome store; before it
// has one no button leads here, and an old link opens the home page. Android
// and Windows have pages of their own beside this (./android, ./windows),
// which lead to the file (./[platform]/file). Anything else is a 404.

import { NextResponse } from "next/server";

import { CHROME_STORE_URL, chromeHref } from "@/components/custom/landing/sticks-sources";

export async function GET(_request: Request, context: { params: Promise<{ platform: string }> }) {
  const { platform } = await context.params;
  if (platform !== "chrome") return NextResponse.json({ error: "Unknown platform" }, { status: 404 });
  const to = chromeHref() && CHROME_STORE_URL ? CHROME_STORE_URL : "/";
  return new NextResponse(null, { status: 302, headers: { location: to, "cache-control": "no-store" } });
}
