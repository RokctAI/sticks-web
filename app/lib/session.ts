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

// ==========================================
// [GENERATED TEMPLATE FILE]
// This file was installed from: auth_sdk
// Feel free to modify and customize this code.
// Note: If you edit this file, the SDK installer will detect your changes
// and automatically skip overwriting it during future upgrades.
// ==========================================

import "server-only";

import { authWithKeys } from "@/app/(auth)/auth";

// auth_sdk-installed session seam. The bare shell commits a neutral copy of
// this module whose functions always resolve to null (no auth surface, no
// sessions); composing auth_sdk overwrites it with this NextAuth-backed
// implementation. Shell gateway code (app/lib/client.ts, app/lib/roles.ts)
// and the base kernel's session reader (app/services/base/session.ts, which
// platform-gateway.ts's paasCall/platformCall go through) import ONLY this
// seam — never "@/app/(auth)/..." directly — so the shell builds identically
// with and without the auth surface installed.

// The person's own keys to the backend (user.apiKey, user.apiSecret) are on
// this session because the gateway signs every call with them. Pages also hand
// this same session on to components that run in the browser (the site header),
// so the keys are not enumerable: code that asks for user.apiKey gets it, and
// everything that copies a session out (page props, JSON, a spread) leaves it
// behind. In development React may warn that such a session is no plain object;
// give the component the fields it needs instead.
const KEYS = ["apiKey", "apiSecret"] as const;

function hideKeys(session: any): any {
  const user = session?.user;
  if (!user) return session;
  for (const key of KEYS) {
    if (user[key] === undefined) continue;
    Object.defineProperty(user, key, { value: user[key], enumerable: false });
  }
  return session;
}

/** The current NextAuth session, or null when unauthenticated. */
export async function auth(): Promise<any> {
  return hideKeys(await authWithKeys());
}

/** Alias kept for call sites that read as "session" rather than "auth". */
export async function getCurrentSession(): Promise<any> {
  return auth();
}
