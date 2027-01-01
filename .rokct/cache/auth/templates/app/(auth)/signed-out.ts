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

// Signing out holds, whatever page is still on its way (agent queue item 1245).
//
// NextAuth writes the sign-in cookie again on every answer to a signed-in
// request. A page that was asked for before "Sign out" and answers after it
// (a link fetched ahead, a slow page, another tab) brings that cookie back.
// So each sign-in has a number of its own inside its sealed cookie, and
// signing out leaves that number in a second cookie. A sign-in cookie with
// that number is nobody's: it reads as signed out, and the next answer takes
// it away. A new sign-in has a new number, so nobody is kept out.

import { cookies } from "next/headers";

export const SIGNED_OUT_COOKIE = "rokct-signed-out";

/** A sign-in cookie that came back lives for 30 days (NextAuth's own time); this outlives it. */
const KEPT_SECONDS = 31 * 24 * 60 * 60;

/** The number a new sign-in gets. */
export const newSignInId = (): string => crypto.randomUUID();

/** Called while signing out, with what the sign-in cookie held. */
export async function rememberSignedOut(signInId: unknown): Promise<void> {
  // A sign-in from before 1.20.1 has no number: it ends as it always did.
  if (typeof signInId !== "string" || !signInId) return;
  const jar = await cookies();
  jar.set(SIGNED_OUT_COOKIE, signInId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: KEPT_SECONDS,
    // As the sign-in cookie itself: NextAuth names it so where the site runs on https.
    secure: jar.getAll().some((cookie) => cookie.name.startsWith("__Secure-")),
  });
}

/** Whether the sign-in with this number was signed out in this browser. */
export async function isSignedOut(signInId: unknown): Promise<boolean> {
  if (typeof signInId !== "string" || !signInId) return false;
  return (await cookies()).get(SIGNED_OUT_COOKIE)?.value === signInId;
}
