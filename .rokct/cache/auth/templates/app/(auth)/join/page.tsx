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

// The link of somebody an owner adds to their business (agent queue item
// 514). The steps are in ./use-join.ts, the calls in ../invite.ts, the look in
// ./join-view.tsx, which a site's home SDK may install its own of.

import type { Metadata } from "next";

import { readInvite } from "../invite";

import { JoinView } from "./join-view";

// The address holds the link's key: no search engine keeps it, and no other site is told it.
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const given = (await searchParams).key;
  const key = typeof given === "string" ? given : "";
  return <JoinView linkKey={key} found={await readInvite(key)} />;
}
