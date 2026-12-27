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

// Adding a person, taking an invite back, taking a person off (./people.ts).
// The server decides who may: only the owner of the business.

import { revalidatePath } from "next/cache";

import { PlatformGatewayError, platformCall } from "@/app/services/base/platform-gateway";

import { getPanel } from "../person";
import { WHY_NOT, type PeopleProblem } from "./words";

const PROBLEMS: Record<number, PeopleProblem> = { 400: "email", 401: "closed", 403: "closed", 404: "gone", 409: "taken", 429: "many", 503: "mail" };

async function act(cmd: string, payload: Record<string, string>): Promise<{ problem?: string }> {
  await getPanel(); // signed in, or on to the sign-in page
  try {
    await platformCall(cmd, payload, { throwOnError: true, timeout: 30_000 });
  } catch (e) {
    const status = e instanceof PlatformGatewayError ? e.status : undefined;
    if (!status || !PROBLEMS[status]) console.error(`${cmd} failed (${status ?? "no answer"})`);
    return { problem: WHY_NOT[(status && PROBLEMS[status]) || "failed"] };
  }
  revalidatePath("/handson/people");
  return {};
}

export const invitePerson = async (email: string) => act("api.sticks.invite_person", { email: String(email).trim().slice(0, 200) });
export const takeBackInvite = async (email: string) => act("api.sticks.take_back_invite", { email: String(email) });
export const takeOffPerson = async (user: string) => act("api.sticks.take_off_person", { user: String(user) });
