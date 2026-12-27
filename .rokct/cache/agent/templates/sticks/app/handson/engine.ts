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
// Server only. Callers: ./page.tsx, ./answer, ./credits, control_sdk's part of the platform's home.

import "server-only";

import { createHash } from "node:crypto";
import { cache } from "react";

import { PlatformGatewayError, platformCall } from "@/app/services/base/platform-gateway";
import { getPlatformSession, sessionAuthorization } from "@/app/services/base/session";
import { normalizeSiteUrl } from "@/app/services/base/tenant-hosts";

import { ZONE } from "./home-format";
import { ownSpace } from "./own-space";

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
  const fresh = await newSession(engine, await ownSpace(session));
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

/** The Sticks each person of the business works with, by the person's sign-in name. Null when they can't be read, or the Sticks server is too old to name them. */
export async function sticksOfPeople(): Promise<Map<string, string[]> | null> {
  const got = await read<{ assignments?: { person: string; botName?: string }[] }>("/internal/assignments/mine");
  if (typeof got === "string") return null;
  const all = new Map<string, string[]>();
  for (const { person, botName } of got.assignments ?? []) {
    if (!botName) return null;
    all.set(person.toLowerCase(), [...(all.get(person.toLowerCase()) ?? []), botName]);
  }
  return all;
}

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

/** Where the business's credits stand, from GET /internal/credits. No balance: nothing counts its credits. */
export interface CreditsNow {
  /** out: its Sticks stopped, nothing is left. low: they run out soon. back: there are new ones since they stopped. */
  state: "ok" | "low" | "out" | "back";
  balance?: number;
  /** How much of the credits is used, 0 to 100. */
  percent?: number;
  renews_at?: string;
}

/** A pack of credits on sale. Without a price in rand only the app sells it. */
export interface CreditPack {
  product_id: string;
  credits: number;
  web_price_zar?: string;
}

export const creditsNow = cache(() => read<CreditsNow>("/internal/credits"));

/** The packs this website can sell, the smallest first. */
export const creditPacks = cache(async (): Promise<(CreditPack & { web_price_zar: string })[] | Missing> => {
  const got = await read<{ packs: CreditPack[] }>("/internal/credits/packs");
  if (typeof got === "string") return got;
  return got.packs
    .filter((p): p is CreditPack & { web_price_zar: string } => Number(p.web_price_zar) > 0)
    .sort((a, b) => a.credits - b.credits);
});

export interface PackPayment {
  order: string;
  checkout: { url: string; fields: Record<string, string> };
}

/** PayFast's page for one pack. owner: only the business's owner pays. Nothing is charged here. */
export async function payForPack(product: string): Promise<PackPayment | "owner" | "failed"> {
  try {
    const res = await call("/internal/credits/checkout", { product_id: product });
    if (res.ok) return (await res.json()) as PackPayment;
    console.error(`the Sticks server answered ${res.status} to a pack's checkout`);
  } catch (e) {
    if (e instanceof Refused) return "owner";
    console.error("a pack's checkout did not reach the Sticks server", e);
  }
  return "failed";
}

/** Whether a paid pack is in the business's credits. Asking again never adds it twice. */
export async function packArrived(product: string, order: string): Promise<boolean> {
  try {
    const res = await call("/internal/credits/top_up", { product_id: product, purchase_token: order });
    // Already used: the platform added it by itself before this page asked.
    return res.ok || (await res.json().catch(() => ({}))).reason === "purchase_already_used";
  } catch (e) {
    console.error("a paid pack was not asked for", e);
    return false;
  }
}
