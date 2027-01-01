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
// A sign-in on a website lasts from its last use, as in the apps (agent queue
// item 1265). The person's keys to the backend stop after 24 hours; the
// refresh token that came with them gets new ones, for 30 days from the last
// time. The sign-in cookie holds both, sealed: no page script can open it.
//
// Runs in middleware.ts, before every page: the one place that can both write
// the cookie and hand the page being opened the new keys. Only the server's
// own no (401, 403, { status: false }) ends a sign-in. No answer, or a web
// page in place of one (a server that restarts), leaves it as it is, and the
// next page asks again.

import { PLATFORM_GATEWAY_PATH } from "@/app/services/base/gateway-constants";

const REFRESH_CMD = "api.auth.refresh";
/** A call that the server answers to anybody signed in, and with 401 to keys that stopped. */
const SIGNED_IN_CMD = "api.system.my_sdks";

/** Keys with less left than this are renewed. They last 24 hours. */
const RENEW_BEFORE_MS = 12 * 60 * 60_000;
const ANSWER_TIMEOUT_MS = 5_000;
/** How long a server that didn't answer is not asked again for one sign-in. */
const SILENCE_MS = 15_000;
/** How often a sign-in without an end of its own is looked after. */
const LOOK_MS = 10 * 60_000;
const KEPT = 5_000;

/** The part of the sign-in cookie this file reads and renews. */
export interface SignInKeys {
  apiKey?: unknown;
  apiSecret?: unknown;
  siteName?: unknown;
  refreshToken?: unknown;
  /** When apiKey and apiSecret stop, in milliseconds. */
  keysEnd?: unknown;
}

type NewKeys = { apiKey: string; apiSecret: string; refreshToken: string; keysEnd: number };
type Verdict<T> = T | "over" | "no answer";
type Kept = Map<string, { until: number; answer: Promise<Verdict<any>> }>;

// A refresh token works once, and a browser asks for several pages at a time
// with the same cookie: they share one renewal, also a page that comes later
// with the old cookie. On globalThis, as Next builds this file more than once.
const shared = globalThis as typeof globalThis & { __authRenewals?: Kept };
const kept: Kept = (shared.__authRenewals ??= new Map());

function once<T>(key: string, ask: () => Promise<Verdict<T>>, keep: (answer: Verdict<T>) => number): Promise<Verdict<T>> {
  const held = kept.get(key);
  if (held && held.until > Date.now()) return held.answer;
  const entry = { until: Date.now() + 2 * ANSWER_TIMEOUT_MS, answer: ask() };
  void entry.answer.then((answer) => { entry.until = keep(answer); });
  kept.delete(key);
  if (kept.size >= KEPT) kept.delete(kept.keys().next().value!);
  kept.set(key, entry);
  return entry.answer;
}

/** What the sign-in answer says about the keys' end, for the cookie. */
export function keysEndOf(expiresAt: unknown): number | undefined {
  const seconds = typeof expiresAt === "number" ? expiresAt : NaN;
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined;
}

async function ask(site: string, cmd: string, payload: object, authorization?: string): Promise<Verdict<any>> {
  try {
    const answer = await fetch(new URL(PLATFORM_GATEWAY_PATH, site.startsWith("http") ? site : `https://${site}`), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(authorization ? { Authorization: authorization } : {}) },
      body: JSON.stringify({ cmd, payload }),
      cache: "no-store",
      signal: AbortSignal.timeout(ANSWER_TIMEOUT_MS),
    });
    const text = await answer.text();
    if (text.trimStart().startsWith("<")) return "no answer";
    if (answer.status === 401 || (answer.status === 403 && cmd === REFRESH_CMD)) return "over";
    if (!answer.ok) return "no answer";
    const said = JSON.parse(text);
    return said?.message && typeof said.message === "object" ? said.message : said;
  } catch {
    return "no answer";
  }
}

async function renew(site: string, refreshToken: string): Promise<Verdict<NewKeys>> {
  const said = await ask(site, REFRESH_CMD, { refresh_token: refreshToken });
  if (typeof said === "string") return said as Verdict<NewKeys>;
  if (said?.status === false) return "over";
  const [apiKey, apiSecret] = String(said?.data?.access_token ?? "").split(":");
  const keysEnd = keysEndOf(said?.data?.expires_at);
  if (!apiKey || !apiSecret || !keysEnd) return "no answer";
  return { apiKey, apiSecret, keysEnd, refreshToken: String(said.data.refresh_token || refreshToken) };
}

/**
 * The sign-in cookie's content for this request: as it is, with new keys, or
 * null once the sign-in is over.
 */
export async function keepSignedIn<T extends SignInKeys>(token: T): Promise<T | null> {
  if (!token.apiKey || !token.apiSecret || !token.siteName) return token;
  const site = String(token.siteName);
  let now = token;
  // More than once: a late page may bring a cookie from before the last renewal.
  for (let i = 0; i < 5 && now.refreshToken && Number(now.keysEnd) > 0; i++) {
    if (Number(now.keysEnd) - Date.now() > RENEW_BEFORE_MS) return now;
    const spent = String(now.refreshToken);
    const got = await once<NewKeys>(`${site}\n${spent}`, () => renew(site, spent), (answer) =>
      typeof answer === "object" ? answer.keysEnd : Date.now() + SILENCE_MS);
    if (got === "over") return null;
    if (typeof got === "string") return now;
    now = { ...now, ...got };
  }
  if (now.refreshToken) return now;
  // No renewal here: over when the keys are.
  if (Number(now.keysEnd) > 0) return Number(now.keysEnd) > Date.now() ? now : null;
  // A sign-in from before this doesn't know its end: the server is asked now and then.
  const authorization = `token ${now.apiKey}:${now.apiSecret}`;
  const said = await once<object>(`${site}\n${authorization}`, () => ask(site, SIGNED_IN_CMD, {}, authorization), (answer) =>
    Date.now() + (answer === "no answer" ? SILENCE_MS : LOOK_MS));
  return said === "over" ? null : now;
}

const SIGN_IN_COOKIE = /^(__Secure-)?authjs\.session-token(\.\d+)?$/;

/**
 * The request's Cookie header with the sign-in cookie that the answer is about
 * to set, so the page being opened works with the new keys and not with the
 * ones that just stopped. Null when the answer leaves the sign-in alone.
 */
export function cookiesAfter(cookieHeader: string | null, setCookies: string[]): string | null {
  const jar = new Map<string, string>();
  for (const part of (cookieHeader ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at > 0) jar.set(part.slice(0, at).trim(), part.slice(at + 1).trim());
  }
  let changed = false;
  for (const line of setCookies) {
    const pair = line.split(";", 1)[0];
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    if (!SIGN_IN_COOKIE.test(name)) continue;
    const value = pair.slice(at + 1).trim();
    changed = true;
    if (value) jar.set(name, value);
    else jar.delete(name);
  }
  return changed ? [...jar].map(([name, value]) => `${name}=${value}`).join("; ") : null;
}
