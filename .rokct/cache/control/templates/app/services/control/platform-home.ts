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

import { ControlBaseService } from "@/app/services/control/base";
import { isNotFound } from "@/app/services/control/errors";

// What the platform's home shows from the hub and the phone line (Ray
// 2026-12-22, queue item 480): the businesses, and what is left with each
// supplier against what businesses can still use.
// Cmds: control:platform_home and control:supplier_balance_set (control_sdk),
// control:phone_stock (telephony_sdk).
// Callers: app/handson/control/home-part.tsx,
// app/actions/handson/control/home/balance.ts.

export interface PlatformHome {
  businesses: { total: number; joined: number; months: { month: string; total: number }[] };
  /** What the plans brought in, less what was given back: this month per currency (rand first), and the last months in rand.
   *  Null, or not there on an older hub, when it can't be read. */
  plans?: { this_month: PlanMoney[]; months: { month: string; total: number }[] } | null;
  /** What the person typed in from Anthropic's own page. */
  anthropic: { usd: number; typed_at: string; real?: RealSpend } | null;
  /** What businesses can still use before their next renewal; null while no plan gives a number of credits. */
  credits_left_usd: number | null;
}

/** What Anthropic charged from the typed moment up to `upto`, about a day ago; both null until the hub has read it. Not
 *  there on an older hub. `state` is how the last try went; "none": the hub has no key to ask with. */
export interface RealSpend {
  state: "ok" | "wait" | "none" | "refused" | "no_access" | "no_answer";
  usd: number | null;
  upto: string | null;
}

export interface PlanMoney {
  currency: string;
  total: number;
  payments: number;
}

export interface PhoneStock {
  free: number;
  waiting: number;
  /** Businesses whose code is not known yet. */
  waiting_anywhere: number;
  short: boolean;
  /** The shortest first. */
  codes: { code: string; place: string; free: number; waiting: number }[];
}

export class PlatformHomeService {
  static caller = (cmd: string, args: Record<string, unknown> = {}): Promise<any> => ControlBaseService.call(cmd, args);

  static async home(): Promise<PlatformHome> {
    return (await this.caller("control:platform_home")).message;
  }

  /** null where the hub has no phone line. */
  static async phoneStock(): Promise<PhoneStock | null> {
    try {
      return (await this.caller("control:phone_stock")).message;
    } catch (e) {
      if (isNotFound(e)) return null;
      throw e;
    }
  }

  static async typeBalance(usd: string): Promise<void> {
    await this.caller("control:supplier_balance_set", { supplier: "anthropic", usd });
  }
}

/** Running short from here down, while nothing says what businesses can still use. */
const LOW_SHARE = 0.2;

/** From when on the engine's own count is needed: where Anthropic's ends, so that nothing comes off twice. */
export const engineFrom = (typed: { typed_at: string; real?: RealSpend }) => typed.real?.upto ?? typed.typed_at;

/** Everything used since the balance was typed in: Anthropic's count, then the engine's. null: neither could be read. */
export function anthropicSpent(typed: { real?: RealSpend }, engine: number | null): number | null {
  const real = typed.real?.usd ?? null;
  return real === null ? engine : Math.round((real + (engine ?? 0)) * 100) / 100;
}

const LATE_MS = 3 * 86_400_000;

/** Whether to say why Anthropic's count doesn't come in: a refused key at once, no answer only once the count is old. */
export function anthropicTrouble(real: RealSpend, now = new Date()): "refused" | "no_access" | "no_answer" | null {
  if (real.state === "refused" || real.state === "no_access") return real.state;
  return real.state === "no_answer" && (!real.upto || now.getTime() - Date.parse(real.upto) > LATE_MS) ? real.state : null;
}

/** What is left at Anthropic: the typed balance less what was used since. */
export function anthropicLeft(typed: { usd: number }, spent: number, canUse: number | null) {
  const left = Math.max(typed.usd - spent, 0);
  return {
    left,
    /** null: enough for whom is not known, so nothing is claimed. */
    enough: canUse !== null ? left > canUse : left <= typed.usd * LOW_SHARE ? false : null,
    /** How much of it businesses could still use, or how much of the typed balance is used, 0 to 100. */
    share: Math.min(100, Math.round(((canUse === null ? spent / (typed.usd || 1) : canUse / (left || 1)) || 0) * 100)),
  };
}

/** The hub's own list is empty and nobody waits: that is no "enough" (Ray 2026-12-23: "it is not seeing lines"). The list
 *  is filled from PortaOne, and only once that is connected. */
export function noNumbers(stock: PhoneStock): boolean {
  return stock.free === 0 && stock.waiting === 0;
}

/** How many numbers to ask for: of the shortest code, else of any code. */
export function numbersToGet(stock: PhoneStock): { n: number; code: string | null; codes: string[] } | null {
  if (!stock.short) return null;
  const short = stock.codes.filter((c) => c.free < c.waiting);
  return short.length
    ? { n: short[0].waiting - short[0].free, code: short[0].code, codes: short.map((c) => c.code) }
    : { n: stock.waiting - stock.free, code: null, codes: [] };
}
