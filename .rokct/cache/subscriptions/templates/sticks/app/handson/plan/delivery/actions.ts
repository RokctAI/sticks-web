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

// The owner turns the delivery platform on or off, and who runs the business says
// how its apps look. Saving a look makes no app.

import { redirect } from "next/navigation";

import { tell } from "../../work/result";

export async function turnDelivery(on: boolean): Promise<{ problem?: string }> {
  const out = await tell<{ on: boolean }>("tenant.api.switch_my_delivery_platform", { on: on ? 1 : 0 });
  if (out.problem) return { problem: out.problem };
  redirect(`/handson/plan/delivery?done=${out.on ? "on" : "off"}`);
}

export async function saveLook(look: { name: string; line: string; colour: string; icon: string }): Promise<{ problem?: string }> {
  const out = await tell("api.builder.app_look.save", {
    name: String(look.name).slice(0, 80),
    line: String(look.line).slice(0, 120),
    colour: String(look.colour).slice(0, 12),
    icon: look.icon === "letter" ? "letter" : "logo",
  });
  if (out.problem) return { problem: out.problem };
  redirect("/handson/plan/delivery?done=look");
}
