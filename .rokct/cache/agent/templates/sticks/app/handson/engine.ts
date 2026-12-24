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

// What a signed-in person's Sticks have for them: the questions that wait, the
// credits used and the open tasks (Ray 2026-12-22, the new signed-in home),
// and the way an answer goes back.
//
// The way in is the app's own. The person's sign-in at Pulsar gets a
// five-minute token there, the Sticks server beside it (the same address,
// under /sticks-engine) trades that for a session, and the session reads. The
// token and the session stay on this server: the browser gets neither, and
// neither goes to any other address. A session is kept in memory for the
// sign-in it was made for, so opening a page does not sign in again.
//
// Server only. Callers: ./page.tsx, ./answer, control_sdk's part of the platform's home.

import "server-only";

import { createHash } from "node:crypto";
import { cache } from "react";

import { PlatformGatewayError, platformCall } from "@/app/services/base/platform-gateway";
import { getPlatformSession, sessionAuthorization } from "@/app/services/base/session";
import { normalizeSiteUrl } from "@/app/services/base/tenant-hosts";

import { ZONE } from "./home-format";

export interface WaitingQuestion {
  question: string;
  /** The website a Stick asks to open; there is no question text then. */
  site: string | null;
  /** The day a tender closes, as 2026-12-30; most questions have none. */
  answer_by: string | null;
  asked_at: string;
  message: string;
  stick: { id: string; name: string; role: string; color: string | null; pronouns: "he" | "she" | null };
}

export interface CreditDays {
  total: number;
  days: { date: string; credits: number }[];
}

/** The answer of the Sticks server's GET /internal/home. */
export interface SticksHome {
  waiting: { count: number; first: WaitingQuestion | null };
  credits: CreditDays | null;
  tasks: { open: number; doing: number };
  /** Only for the platform's owner: every business's credits, and what Claude models cost since a day they name. */
  platform?: { credits: CreditDays | null; claude_spent_usd: number | null };
}

/** One question in full, from GET /internal/waiting. */
export interface AskCard extends WaitingQuestion {
  full: string;
  /** What the Stick wrote above the question. */
  said: string;
  detail: string;
  draft: { kind: string; to: string; subject: string; body: string; reply_to: string; files: string[] } | null;
  options: { id: string; label: string }[];
  /** The person may answer in their own words too. */
  typed: boolean;
  /** Only the app can take this answer: it needs a password, a card or another secret. */
  in_app: boolean;
}

/** none: the person has no Stick to sign in to. unreachable: the Sticks server did not answer. */
export type Missing = "none" | "unreachable";

const TIMEOUT_MS = 8_000;
/** Renewed this long before it runs out. */
const EARLY_MS = 5 * 60_000;
const MOST_KEPT = 500;
const kept = new Map<string, { bearer: string; until: number }>();

class Refused extends Error {}

async function send(url: string, bearer: string, body?: unknown): Promise<Response> {
  const res = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: { authorization: `Bearer ${bearer}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 401 || res.status === 403) throw new Refused(String(res.status));
  return res;
}

async function answerOf(res: Response): Promise<any> {
  if (!res.ok) throw new Error(`the Sticks server answered ${res.status}`);
  return res.json();
}

/** At the platform's address a person names the business they work in: Sticks Platforms, first on their list. */
async function ownSpace(user: Record<string, unknown>): Promise<string | undefined> {
  if (user.platformAdmin !== true) return undefined;
  const list = await platformCall<{ spaces?: { space?: string }[] }>("api.platform.spaces", {}, { throwOnError: true });
  return list?.spaces?.[0]?.space;
}

async function newSession(engine: string, space: string | undefined) {
  let token: string | undefined;
  try {
    token = (await platformCall<{ token?: string }>("api.sticks.engine_token", space ? { space } : {}, { throwOnError: true }))?.token;
  } catch (e) {
    const status = e instanceof PlatformGatewayError ? e.status : undefined;
    if (status === 401 || status === 403) throw new Refused(String(status));
    throw e;
  }
  if (!token) throw new Error("Pulsar gave no token for the Sticks server");
  const made = await answerOf(await send(`${engine}/internal/pulsar/sign-in`, token, {}));
  return { bearer: String(made.token), until: Date.parse(made.expiresAt) - EARLY_MS };
}

async function call(path: string, body?: unknown): Promise<Response> {
  const session = await getPlatformSession();
  const user = session?.user;
  const site = normalizeSiteUrl(user?.siteName);
  const signedIn = sessionAuthorization(session);
  if (!user || !site || !signedIn) throw new Refused("not signed in");
  const engine = `${site}/sticks-engine`;
  const key = createHash("sha256").update(`${site}\n${signedIn}`).digest("hex");

  const held = kept.get(key);
  if (held && held.until > Date.now()) {
    try {
      return await send(engine + path, held.bearer, body);
    } catch (e) {
      if (!(e instanceof Refused)) throw e;
      kept.delete(key); // ended early, by a new password for instance: sign in once more below
    }
  }
  const fresh = await newSession(engine, await ownSpace(user));
  if (kept.size >= MOST_KEPT) kept.delete(kept.keys().next().value!);
  kept.set(key, fresh);
  return send(engine + path, fresh.bearer, body);
}

async function read<T>(path: string): Promise<T | Missing> {
  try {
    return await answerOf(await call(path));
  } catch (e) {
    if (e instanceof Refused) return "none";
    console.error(`${path.split("?")[0]} of the Sticks server was not read`, e);
    return "unreachable";
  }
}

/** Read once per page. `since` (a moment, for the platform's owner) is where what Claude models cost starts. */
export const sticksHome = cache((since?: string) =>
  read<SticksHome>(`/internal/home?${new URLSearchParams({ tz: ZONE, ...(since ? { since } : {}) })}`),
);

/** Every question that waits for this person, the oldest first. Read once per page: the menu counts them, the home shows them. */
export const askCards = cache(async (): Promise<AskCard[] | Missing> => {
  const got = await read<{ items: AskCard[] }>("/internal/waiting");
  return typeof got === "string" ? got : got.items;
});

/** Sends one answer: an option of the question, or the person's own words. gone: it no longer waits. */
export async function sendAnswer(answer: { message: string; option?: string; text?: string }): Promise<"sent" | "gone" | "failed"> {
  try {
    const res = await call("/internal/waiting/answer", answer);
    if (res.ok) return "sent";
    if (res.status === 409) return "gone";
    console.error(`the Sticks server answered ${res.status} to an answer`);
  } catch (e) {
    console.error("an answer did not reach the Sticks server", e);
  }
  return "failed";
}
