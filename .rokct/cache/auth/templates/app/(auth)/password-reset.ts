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

// "Forgot password?" on the web (queue item 446): a code by email, then the
// code with a new password. The same two platform cmds the apps' auth_sdk
// uses (core pulsar/user_api_v16.py), so the web and the apps answer alike.
//
//   1. api.user.forgot_password { user } mails a 6-digit code when the email
//      has an account. The answer is the same when it has none, so the page
//      says the same too.
//   2. api.user.forgot_password_confirm { email, verify_code, password }
//      saves the new password. It signs nobody in: the person then signs in as
//      always, with their two-factor code where the account has one.
//
// Asked at the tenant's own site on a tenant's domain (the header middleware.ts
// forwards), else at the platform address, which finds the business of an email
// by itself. Never at a site named in a link: a new password must not go to
// an address someone else picked.
//
// Built by Claude Duet, 2026-12-22. Why: the link opened a page that only said
// it was a placeholder.

import { headers } from "next/headers";

import {
  PlatformGatewayError,
  platformCall,
} from "@/app/services/base/platform-gateway";
import { TENANT_SITE_HEADER } from "@/app/services/base/tenant-host-control";
import { envBaseUrl, normalizeSiteUrl } from "@/app/services/base/tenant-hosts";

import { cleanEmail } from "./account-email";
import { cleanCode } from "./two-factor";

/**
 * Why a step didn't go through; the page has the words for each. `wait`: too
 * many tries for now. `code`: wrong, used or too old. `later`: our side.
 */
export type PasswordResetProblem = "email" | "code" | "short" | "wait" | "later";
export type PasswordResetResult = { ok: true } | { ok: false; why: PasswordResetProblem };

const no = (why: PasswordResetProblem): PasswordResetResult => ({ ok: false, why });

/** One guest call to the site that keeps the account: the status it answered with. */
async function ask(cmd: string, payload: Record<string, string>): Promise<number> {
  const site = (await headers()).get(TENANT_SITE_HEADER)?.trim();
  const baseUrl = site ? normalizeSiteUrl(site) : envBaseUrl();
  if (!baseUrl) return 503;
  try {
    const reply = await platformCall<{ status_code?: number }>(cmd, payload, {
      baseUrl,
      session: null,
      requireAuth: false,
      visitor: true, // the limits count the person asking, not this website
      throwOnError: true,
    });
    return reply ? Number(reply.status_code ?? 200) : 502;
  } catch (e) {
    // Only what kind of failure it was: never the email, the code or the password.
    const status = e instanceof PlatformGatewayError ? (e.status ?? 503) : 500;
    if (status !== 429) console.error(`[auth] ${cmd} failed (${status})`);
    return status;
  }
}

/** Step 1: mail a code to this email, if it has an account. */
export async function requestPasswordReset(input: { email: string }): Promise<PasswordResetResult> {
  const email = cleanEmail(input?.email);
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return no("email");
  const status = await ask("api.user.forgot_password", { user: email });
  if (status < 400) return { ok: true };
  return no(status === 429 ? "wait" : "later");
}

/** Step 2: the mailed code and the new password. */
export async function confirmPasswordReset(input: {
  email: string;
  code: string;
  password: string;
}): Promise<PasswordResetResult> {
  const email = cleanEmail(input?.email);
  const code = cleanCode(String(input?.code ?? ""));
  const password = typeof input?.password === "string" ? input.password : "";
  if (!email) return no("email");
  if (code.length !== 6) return no("code");
  if (password.length < 8) return no("short"); // as sign-up asks
  const status = await ask("api.user.forgot_password_confirm", { email, verify_code: code, password });
  if (status < 400) return { ok: true };
  if (status === 429) return no("wait");
  return no(status < 500 ? "code" : "later");
}
