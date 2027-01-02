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
// A business's own delivery platform (Ray 2027-01-01: "Yes. A switch bring app
// customize options"): the switch (tenant.api.my_delivery_platform, this SDK's
// server part) and how its apps look (api.builder.app_look.get, RokctAI/corporate
// builder/pulsar). Null from a server that doesn't know it yet.

import "server-only";

import { ask } from "../../work/result";

export interface Delivery {
  /** Its plan holds one. */
  allowed: boolean;
  on: boolean;
  /** Only the owner. */
  may_switch: boolean;
  shops?: number;
  drivers?: number;
  open_orders?: number;
}

export interface Look {
  /** Somebody chose it; until then it is the business's own name. */
  saved: boolean;
  name: string;
  line: string;
  /** #1565C0, and black or white for the text on it. */
  colour: string;
  text: string;
  icon: "logo" | "letter";
  /** What stands behind the name in each app: "", " Manager", " Driver". */
  apps: { app: string; more: string }[];
  colours: { colour: string; text: string }[];
  longest_name: number;
  longest_line: number;
}

export async function readDelivery(): Promise<Delivery | null> {
  const out = await ask<Delivery>("tenant.api.my_delivery_platform", {});
  return typeof out === "string" || !out.allowed || !(out.on || out.may_switch) ? null : out;
}

export async function readLook(): Promise<Look | null> {
  const out = await ask<Look & { on: boolean }>("api.builder.app_look.get", {});
  return typeof out === "string" || !out.on ? null : out;
}

/** Where its logo is, on the page of pay's erp web part that gives the picture; null without one. */
export async function readLogo(): Promise<string | null> {
  const out = await ask<{ version?: string }>("api.erp.own_logo.get", {});
  return typeof out === "string" || !out.version ? null : `/handson/business/logo?v=${encodeURIComponent(out.version)}`;
}
