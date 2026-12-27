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

// The link of somebody an owner adds to their business (agent queue item 514):
// usesticks.com/join?key=... Two guest calls of the platform
// (core pulsar/business_people.py):
//
//   1. api.user.invite { key } says which business and which email it is for.
//      It changes nothing, so a mail program that opens every link does no harm.
//   2. api.user.accept_invite { key, name, password } lets them in, once. It
//      signs nobody in: that goes the way of the sign-in page (./actions.ts).
//
// Asked at the tenant's own site on a tenant's domain (the header middleware.ts
// forwards), else at the platform address; the key itself names the business.
// Never at a site named in the link: a password must not go to an address
// someone else picked.
//
// Built by Claude Duet, 2026-12-23 (Ray: "Yes", to the picture).

import { headers } from "next/headers";

import {
  PlatformGatewayError,
  platformCall,
} from "@/app/services/base/platform-gateway";
import { TENANT_SITE_HEADER } from "@/app/services/base/tenant-host-control";
import { envBaseUrl, normalizeSiteUrl } from "@/app/services/base/tenant-hosts";

import { signIn } from "./auth";

export interface Invite {
  business: string;
  email: string;
}

/**
 * dead: used, taken back, too old or never one. closed: the business can't add
 * people now. taken: the email got an account elsewhere meanwhile.
 */
export type JoinProblem = "dead" | "closed" | "taken" | "name" | "short" | "wait" | "later";
export type InviteResult = { ok: true; invite: Invite } | { ok: false; why: JoinProblem };
/** signedIn false: they are in, but have to sign in by themselves. */
export type JoinResult = { ok: true; signedIn: boolean } | { ok: false; why: JoinProblem };

const WHY: Record<number, JoinProblem> = {
  400: "name", 403: "closed", 409: "taken", 410: "dead", 422: "short", 429: "wait",
};

async function ask(cmd: string, payload: Record<string, string>): Promise<{ status: number; reply?: any }> {
  const site = (await headers()).get(TENANT_SITE_HEADER)?.trim();
  const baseUrl = site ? normalizeSiteUrl(site) : envBaseUrl();
  if (!baseUrl) return { status: 503 };
  try {
    const reply = await platformCall<any>(cmd, payload, {
      baseUrl,
      session: null,
      requireAuth: false,
      visitor: true, // the limits count the person asking, not this website
      throwOnError: true,
    });
    return { status: reply?.email ? 200 : 502, reply };
  } catch (e) {
    // Only what kind of failure it was: never the key, the name or the password.
    const status = e instanceof PlatformGatewayError ? (e.status ?? 503) : 500;
    if (!WHY[status]) console.error(`[auth] ${cmd} failed (${status})`);
    return { status };
  }
}

const no = (status: number): { ok: false; why: JoinProblem } => ({ ok: false, why: WHY[status] ?? "later" });

/** What the page shows before anything is typed. */
export async function readInvite(key: string): Promise<InviteResult> {
  if (typeof key !== "string" || !key) return { ok: false, why: "dead" };
  const { status, reply } = await ask("api.user.invite", { key });
  if (status !== 200) return no(status);
  return { ok: true, invite: { business: String(reply.business ?? ""), email: String(reply.email) } };
}

/** "Save and sign in". */
export async function joinBusiness(input: { key: string; name: string; password: string }): Promise<JoinResult> {
  const key = typeof input?.key === "string" ? input.key : "";
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const password = typeof input?.password === "string" ? input.password : "";
  if (!key) return { ok: false, why: "dead" };
  if (!name) return { ok: false, why: "name" };
  if (password.length < 8) return { ok: false, why: "short" }; // as sign-up asks
  const { status, reply } = await ask("api.user.accept_invite", { key, name, password });
  if (status !== 200) return no(status);
  try {
    await signIn("credentials", { email: String(reply.email), password, is_paas: "true", redirect: false });
    return { ok: true, signedIn: true };
  } catch (e) {
    console.warn("[auth] sign-in after joining a business failed:", (e as Error)?.name);
    return { ok: true, signedIn: false };
  }
}
