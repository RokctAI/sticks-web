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

// Who can sign in to the business, on usesticks.com too (queue item 514; Ray
// 2026-12-23: "I hope also site have this"): the same page, words and calls as
// the Sticks app's People (core pulsar/business_people.py, which lets only the
// owner in). Which Stick each person works with comes from the Sticks server.

import "server-only";

import { cache } from "react";

import { currentLocale } from "@/app/lib/i18n";

import { sticksOfPeople } from "../engine";
import { dayMonth } from "../home-format";
import { ask, type Refusal } from "../work/result";

export interface Person {
  user: string;
  full_name: string;
  owner: boolean;
  you: boolean;
  /** From Sticks Platforms, looking after this business. */
  platform: boolean;
  can_take_off: boolean;
  /** The Sticks they work with, by name; null when that can't be read now. */
  sticks: string[] | null;
}

export interface People {
  business: string;
  /** The plan lets the owner add people (Team and Ultra). */
  can_add: boolean;
  people: Person[];
  /** until: the last day the link works, in words. */
  invited: { email: string; until: string }[];
}

const asked = cache(() => ask<People>("api.sticks.business_people", {}));

export async function readPeople(): Promise<People | Refusal> {
  const [got, sticks] = await Promise.all([asked(), sticksOfPeople()]);
  if (typeof got === "string") return got;
  return {
    ...got,
    invited: got.invited.map((i) => ({ ...i, until: dayMonth(i.until, currentLocale()) })),
    people: got.people.map((p) => ({ ...p, sticks: sticks && (sticks.get(p.user.toLowerCase()) ?? []) })),
  };
}

/** The menu has the page for the owner, once people can be added, or while some are still in after the plan changed. */
export async function hasPeople(): Promise<boolean> {
  const got = await asked();
  return typeof got !== "string" && (got.can_add || got.invited.length > 0 || got.people.some((p) => p.can_take_off));
}
