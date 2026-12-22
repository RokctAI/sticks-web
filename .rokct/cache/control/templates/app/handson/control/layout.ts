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

// Every page under /handson/control is the platform's own (Ray 2026-12-22: a
// business sees "only its own pages"). Typing the address does not open one:
// for anyone who does not run the platform the page is not there. The menu
// (agent_sdk's Sticks frame) leaves these pages out for them too, and the
// server refuses every call behind them.

import type { ReactNode } from "react";
import { notFound } from "next/navigation";

import { auth } from "@/app/(auth)/auth";
import { isPlatformStaff } from "@/app/(auth)/platform-staff";

export default async function PlatformPagesLayout({ children }: { children: ReactNode }) {
  if (!isPlatformStaff((await auth())?.user as any)) notFound();
  return children;
}
