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

/* The /funding filter bar (Ray 2026-12-10): applying a filter updates the
 * page in place and keeps the scroll, instead of a full page load. Other
 * lists' filters stay as they are; this list goes back to its first page.
 * The chips and Clear take a filter off the same way.
 *
 * Every move here asks for the route that draws the page (funding-place.ts
 * says why), so it works at the first press, and the address bar gets the
 * address people see. With no script it is a plain form with plain links. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useLayoutEffect } from "react";

import { addressAfter, movedTo } from "@/components/custom/landing/funding-place";

/** The list whose filter was changed last, until the address bar names it. */
let changed: string | null = null;

export function FundingFilterForm({ kind, children }: { kind: string; children: ReactNode }) {
  const router = useRouter();
  // After every draw: Apply with the same filter draws the same form again, and its address needs this too.
  useLayoutEffect(() => {
    const { pathname, search, hash } = window.location;
    const address = addressAfter(pathname + search, hash, changed);
    if (address === null) return;
    changed = null;
    window.history.replaceState(window.history.state, "", address);
  });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = new URLSearchParams(window.location.search);
    for (const key of [kind, `${kind}_q`, `${kind}_place`, `${kind}_type`]) q.delete(key);
    new FormData(e.currentTarget).forEach((v, k) => {
      if (typeof v === "string" && v.trim()) q.set(k, v.trim());
    });
    const qs = q.toString();
    changed = kind;
    router.push(movedTo(`/funding${qs ? `?${qs}` : ""}`), { scroll: false });
  };
  return (
    <form className="fund-filter" method="get" action={`/funding#${kind}`} onSubmit={submit}>
      {children}
    </form>
  );
}

/** A link that takes a filter off: a chip's ×, or Clear. */
export function FundingFilterOff({ kind, href, className, label, children }: { kind: string; href: string; className: string; label?: string; children: ReactNode }) {
  const router = useRouter();
  const move = (e: { preventDefault: () => void }) => {
    e.preventDefault();
    changed = kind;
    router.push(movedTo(href), { scroll: false });
  };
  return (
    <Link className={className} href={href} prefetch={false} scroll={false} onNavigate={move} aria-label={label}>
      {children}
    </Link>
  );
}
