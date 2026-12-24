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

// What a work page gets back from the server: the answer, or why not, in
// words a person can use. Server only.

import "server-only";

import { PlatformGatewayError, platformCall } from "@/app/services/base/platform-gateway";
import { getPlatformSession } from "@/app/services/base/session";

import { ownSpace, SPACE_HEADER } from "../own-space";

/** "closed": this person may not open it. "gone": it isn't there (any more). "failed": the server could not be asked. */
export type Refusal = "closed" | "gone" | "failed";

/** One call. A refusal comes back as a word, so that every page can say what is the matter. */
export async function ask<T extends object>(cmd: string, payload: Record<string, unknown>): Promise<T | Refusal> {
  try {
    const session = await getPlatformSession();
    const space = await ownSpace(session);
    const headers = space ? { [SPACE_HEADER]: space } : undefined;
    const out = await platformCall<T>(cmd, payload, { session, headers, throwOnError: true, timeout: 30_000 });
    return out ?? "failed";
  } catch (e) {
    const status = e instanceof PlatformGatewayError ? e.status : undefined;
    if (status === 401 || status === 403) return "closed";
    if (status === 404) return "gone";
    console.error(`a work page got no answer from ${cmd}`, e);
    return "failed";
  }
}

export const REFUSALS: Record<Refusal, string> = {
  closed: "You don't have the rights for this page. Ask the owner of the business.",
  gone: "It isn't there any more.",
  failed: "We couldn't reach your business just now. Open this page again in a minute.",
};
