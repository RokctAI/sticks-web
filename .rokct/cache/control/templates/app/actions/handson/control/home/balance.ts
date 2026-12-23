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

import { revalidatePath } from "next/cache";

import { auth } from "@/app/(auth)/auth";
import { isPlatformStaff } from "@/app/(auth)/platform-staff";
import { PlatformHomeService } from "@/app/services/control/platform-home";

// Keeps the balance a person read on Anthropic's page (the form on the
// platform's home). Staff only here; the hub enforces System Manager as well.

export interface BalanceState {
  problem?: string;
  /** When it was kept. */
  saved?: number;
}

export async function typeBalance(_: BalanceState, form: FormData): Promise<BalanceState> {
  if (!isPlatformStaff((await auth())?.user as any)) return { problem: "Not allowed." };
  const usd = String(form.get("usd") ?? "").replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(usd)) return { problem: "Type the balance in dollars, like 420.50." };
  try {
    await PlatformHomeService.typeBalance(usd);
  } catch (e) {
    console.error("the supplier balance was not kept", e);
    return { problem: "It wasn't saved. Try again." };
  }
  revalidatePath("/handson");
  return { saved: Date.now() };
}
