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

// How a business stands whose plan has stopped, and what it still can (Ray
// 2026-12-23; agent queue item 815): it reads everything, makes two quotes and
// can leave with an export. The server decides all of it (core
// pulsar.unpaid_business); the pages only say so. Server only.
// Callers: ./pay-again.tsx, ./page.tsx, ./export, and the work pages of the SDKs.

import "server-only";

import { cache } from "react";

import { platformCall } from "@/app/services/base/platform-gateway";

import { payAgainPath } from "./pay-words";

export interface Unpaid {
  /** Sticks Platforms put the plan on hold, so paying doesn't open it. */
  by_hand: boolean;
  quotes_left: number;
  business: string;
  email: string;
  /** This person may take the export that closes the account. */
  can_export: boolean;
  /** The export was asked for: the last day to pay and stay. */
  closes_on: string | null;
  /** The day the business's data goes, once it was told. */
  deletes_on: string | null;
  /** Its data is gone; the account is still there. */
  cleared: boolean;
  /** usesticks.com/card for this plan, or null where it can't be paid here. */
  pay: string | null;
}

/** null: the plan is paid, or the server couldn't say; the server still holds its own limits then. */
export const getUnpaid = cache(async (): Promise<Unpaid | null> => {
  try {
    const got = await platformCall<{ stopped: boolean; pay_url?: string | null } & Omit<Unpaid, "pay">>("api.unpaid.get", {}, { throwOnError: true });
    return got?.stopped ? { ...got, pay: payAgainPath(got.pay_url) } : null;
  } catch (e) {
    console.error("how the business's plan stands was not read", e);
    return null;
  }
});

/** How many quotes it can still make; null for a business that pays. */
export const quotesLeft = (unpaid: Unpaid | null): number | null => unpaid && (unpaid.cleared ? 0 : unpaid.quotes_left);
