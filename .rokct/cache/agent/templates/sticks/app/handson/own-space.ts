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

// The business a platform administrator works in. They sign in at the
// platform's own address, outside every business, and the server lets them
// into one they manage when a call names it (core pulsar/space_calls.py):
// Sticks Platforms, first on their list. Without that name every page of a
// business says "not found" to them (Ray 2026-12-24, after the move to the
// one site: his Customers and Your business were gone).
//
// Server only. Callers: ./engine.ts, ./work/result.ts.

import "server-only";

import { platformCall } from "@/app/services/base/platform-gateway";
import { sessionAuthorization, type PlatformSession } from "@/app/services/base/session";

/** What the server reads the business's key from. It checks who asks, and only at the platform's address. */
export const SPACE_HEADER = "X-Pulsar-Space";

const KEPT_MS = 10 * 60_000;
const MOST_KEPT = 500;
const kept = new Map<string, { space: string; until: number }>();

/** The key of that business, or undefined for everybody signed in at a business's own address. Throws when the server gives none. */
export async function ownSpace(session: PlatformSession | null | undefined): Promise<string | undefined> {
  if ((session?.user as Record<string, unknown> | undefined)?.platformAdmin !== true) return undefined;
  const key = `${session?.user?.siteName}\n${sessionAuthorization(session)}`;
  const held = kept.get(key);
  if (held && held.until > Date.now()) return held.space;
  const list = await platformCall<{ spaces?: { space?: string }[] }>("api.platform.spaces", {}, { session, throwOnError: true });
  const space = list?.spaces?.[0]?.space;
  if (!space) throw new Error("the platform names no business for this administrator");
  kept.delete(key);
  if (kept.size >= MOST_KEPT) kept.delete(kept.keys().next().value!);
  kept.set(key, { space, until: Date.now() + KEPT_MS });
  return space;
}
