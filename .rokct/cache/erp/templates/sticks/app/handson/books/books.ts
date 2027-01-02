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

// Reads the business's paperwork from its own server, as the person who is
// signed in: the server decides what they may see (api.erp.by_hand.*).

import "server-only";

import { ask, type Refusal } from "../work/result";
import type { Book, Business, Kind, Listed, OwnAddress, OwnBank, OwnLogo } from "./kinds";

export const listBooks = (kind: Kind, q: { search?: string; show?: string; start?: number; limit?: number } = {}): Promise<Listed | Refusal> =>
  ask<Listed>("api.erp.by_hand.list", { kind, ...q });

export const readBook = (kind: Kind, name: string): Promise<Book | Refusal> => ask<Book>("api.erp.by_hand.get", { kind, name });

/** The number to offer when this person should be asked where to start; null when there is nothing to ask. */
export async function firstNumber(kind: "quotes" | "invoices"): Promise<string | null> {
  const out = await ask<{ ask: boolean; suggest: string }>("api.erp.numbers.first", { kind });
  return typeof out !== "string" && out.ask ? out.suggest : null;
}

export const readBusiness = (): Promise<Business | Refusal> => ask<Business>("api.erp.by_hand.business", {});

/** Where customers pay; null for who may not see it, and from a server that doesn't know it yet. */
export async function readOwnBank(): Promise<OwnBank | null> {
  const out = await ask<OwnBank>("api.erp.own_bank.get", {});
  return typeof out === "string" ? null : out;
}

/** Whether this person may bring lists over from another system; false from a server that doesn't know it yet. */
export async function mayBringOver(): Promise<boolean> {
  const out = await ask<{ can?: boolean }>("api.bring_over.state", {});
  return typeof out !== "string" && out.can === true;
}

/** The business's own address; null for who may not see it, and from a server that doesn't know it yet. */
export async function readOwnAddress(): Promise<OwnAddress | null> {
  const out = await ask<OwnAddress>("api.erp.own_address.get", {});
  return typeof out === "string" ? null : out;
}

/** The business's logo, without the picture when it is the one called have; null for who may not see it, and from a server that doesn't know it yet. */
export async function readOwnLogo(have?: string): Promise<OwnLogo | null> {
  const out = await ask<OwnLogo>("api.erp.own_logo.get", have ? { have } : {});
  return typeof out === "string" ? null : out;
}
