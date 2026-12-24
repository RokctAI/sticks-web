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

"use client";

// The small pieces that the signed-in frame is made of: a page's picture in
// the menu, a link that fetches its page while the mouse is still on its way,
// and the number of new things beside it.

import Link from "next/link";
import { Suspense, use, useEffect, useRef, useState, type ComponentProps } from "react";
import {
  RiBillLine,
  RiBugLine,
  RiCoinsLine,
  RiFileList3Line,
  RiFileTextLine,
  RiGroupLine,
  RiHome5Line,
  RiPriceTag3Line,
  RiServerLine,
  RiStore2Line,
  RiTaskLine,
  RiTeamLine,
  RiToggleLine,
  RiVipCrownLine,
  type RemixiconComponentType,
} from "@remixicon/react";

const ICONS: Record<string, RemixiconComponentType> = {
  "/handson": RiHome5Line,
  "/handson/customers": RiGroupLine,
  "/handson/quotes": RiFileList3Line,
  "/handson/invoices": RiBillLine,
  "/handson/products": RiPriceTag3Line,
  "/handson/business": RiStore2Line,
  "/handson/tasks": RiTaskLine,
  "/handson/people": RiTeamLine,
  "/handson/credits": RiCoinsLine,
  "/handson/plan": RiVipCrownLine,
  "/handson/control/fleet": RiServerLine,
  "/handson/control/feature-switches": RiToggleLine,
  "/handson/control/errors": RiBugLine,
};

/** A page without a picture of its own gets a sheet of paper. */
export function PageIcon({ href }: { href: string }) {
  const Icon = ICONS[href] ?? RiFileTextLine;
  return <Icon aria-hidden="true" />;
}

/** A pointer that only passes by fetches nothing. */
const REST_MS = 70;

/** A link to another signed-in page. A pointer that rests on it, or a finger that lands on it, already fetches the page. */
export function PanelLink(props: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [near, setNear] = useState(false);
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(rest.current), []);
  return (
    <Link
      {...props}
      prefetch={near}
      onPointerEnter={() => {
        rest.current = setTimeout(() => setNear(true), REST_MS);
      }}
      onPointerLeave={() => clearTimeout(rest.current)}
      onTouchStart={() => setNear(true)}
      onFocus={() => setNear(true)}
    />
  );
}

export type Counts = Promise<Record<string, number>>;

function HowMany({ counts, hrefs }: { counts: Counts; hrefs: string[] }) {
  const all = use(counts);
  const n = hrefs.reduce((sum, href) => sum + (all[href] ?? 0), 0);
  return n > 0 ? <i className="panel-count">{n > 99 ? "99+" : n}</i> : null;
}

/** The new things on these pages, once they are counted; nothing until then, and nothing at none. */
export function Count(props: { counts: Counts; hrefs: string[] }) {
  return (
    <Suspense fallback={null}>
      <HowMany {...props} />
    </Suspense>
  );
}
