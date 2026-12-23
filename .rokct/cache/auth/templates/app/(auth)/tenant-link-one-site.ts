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
// The ONE-SITE tenant link: one sign-in page for the platform and every
// business on it (usesticks.com). No local store.
//
// Selected by `ROKCT_TENANT_LINK=one-site` (./tenant-link.ts). The server
// behind the page (ROKCT_BASE_URL, the platform address) keeps every
// business, and each business signs in at its own address on the same base
// domain. An email has one account, so the platform address can say which
// address it is: `api.platform.sign_in_at` (core pulsar/web_sign_in.py),
// which answers a right password only and gives no token. ./auth.ts then
// signs in at that address as at any other, two-factor code included.
//
// A server that isn't the one site yet answers that cmd with 404: then the
// sign-in goes to the platform address, as "single-tenant" does.
//
// Built by Claude Duet, 2026-12-22 (Ray, on usesticks.com: "it's for me and
// tenants"). Why: the page only ever asked the platform address, which takes
// platform administrators alone once the businesses move there.

import {
  PlatformGatewayError,
  platformCall,
} from "@/app/services/base/platform-gateway";
import { envBaseUrl, normalizeSiteUrl } from "@/app/services/base/tenant-hosts";

import type { TenantLink, TenantLinkRecord } from "./tenant-link";
import singleTenant from "./tenant-link-single";

export const SIGN_IN_AT_CMD = "api.platform.sign_in_at";

/** The platform address, or an address beside it on the same base domain. */
export function isOwnSite(site: string | null | undefined): boolean {
  const own = envBaseUrl();
  const url = normalizeSiteUrl(site);
  if (!own || !url) return false;
  try {
    const a = new URL(own);
    const b = new URL(url);
    if (a.origin === b.origin) return true;
    const base = a.hostname.split(".").slice(1).join(".");
    const label = b.hostname.slice(0, -(base.length + 1));
    return (
      base.includes(".") &&
      a.protocol === b.protocol &&
      a.port === b.port &&
      b.hostname === `${label}.${base}` &&
      /^[a-z0-9-]+$/.test(label)
    );
  } catch {
    return false;
  }
}

const oneSiteTenantLink: TenantLink = {
  ...singleTenant,

  allowsSite: isOwnSite,

  async resolveLink(
    email: string,
    password?: string,
  ): Promise<TenantLinkRecord | null> {
    const own = await singleTenant.resolveLink(email);
    // With no password (the code step, which names its site) nothing is asked.
    if (!own || !password) return own;
    try {
      const answer = await platformCall<{ site?: unknown }>(
        SIGN_IN_AT_CMD,
        { usr: email, pwd: password },
        {
          baseUrl: own.siteName ?? undefined,
          session: null,
          requireAuth: false,
          throwOnError: true,
          visitor: true,
        },
      );
      const site = typeof answer?.site === "string" ? answer.site : null;
      return site && isOwnSite(site)
        ? { siteName: site }
        : { siteName: null, refused: true };
    } catch (e) {
      const status = e instanceof PlatformGatewayError ? e.status : undefined;
      if (status === 404) return own; // not the one site yet
      if (status === 401) return { siteName: null, refused: true };
      throw e;
    }
  },
};

export default oneSiteTenantLink;
