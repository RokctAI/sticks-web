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
// Who the platform's own pages are for: the people who run the platform this
// site is configured with (ROKCT_BASE_URL), never a business's own staff.
// A business's administrator is a System Manager too, inside their business,
// so a role alone doesn't open these pages: the sign-in must have been at the
// platform itself. The server checks every call again.
// Callers: control_sdk (/handson/control), agent_sdk's Sticks frame (its menu).
// Built by Claude Duet, 2026-12-22 (Ray, on usesticks.com: "it's for me and
// tenants").

import { envBaseUrl, sameSite } from "@/app/services/base/tenant-hosts";

const RUNS_THE_PLATFORM = ["admin", "System Manager", "Administrator"];

/** The session's user, as ./auth.ts fills it in. */
export interface SignedIn {
  siteName?: string | null;
  roles?: string[];
  platformAdmin?: boolean;
}

/** True for a person signed in at the platform itself who runs it. */
export function isPlatformStaff(user: SignedIn | null | undefined): boolean {
  if (!user || !sameSite(user.siteName, envBaseUrl())) return false;
  return (
    user.platformAdmin === true ||
    (user.roles ?? []).some((role) => RUNS_THE_PLATFORM.includes(role))
  );
}
