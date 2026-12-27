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

// Asks the server for the export that closes the account (./export-form.tsx).
// It checks who asks, the plan and the name.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { PlatformGatewayError, platformCall } from "@/app/services/base/platform-gateway";

import { getPanel } from "../person";

export type Asked = { problem?: string };

export async function askExport(_: Asked, form: FormData): Promise<Asked> {
  await getPanel(); // signed in, or on to the sign-in page
  try {
    await platformCall("api.unpaid.export", { name: String(form.get("name") ?? "").slice(0, 140) }, { throwOnError: true });
  } catch (e) {
    if (e instanceof PlatformGatewayError && e.status === 417) return { problem: "That isn't the name of your business. Type it as it stands here." };
    if (e instanceof PlatformGatewayError && e.status === 403) return { problem: "Only the owner of the business can do this." };
    console.error("the export was not asked for", e);
    return { problem: "This didn't go through. Try again." };
  }
  revalidatePath("/handson", "layout"); // the card above every page has the last day now
  redirect("/handson/export");
}
