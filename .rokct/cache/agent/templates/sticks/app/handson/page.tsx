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

// The panel's home: a card for every page this person can open. A business
// whose plan has no web page yet is sent to the app, where its Sticks are.

import Link from "next/link";

import { tx } from "@/app/lib/i18n/phrases";

import { getPanel } from "./person";

const DOWNLOADS = [
  { href: "/download/android", label: "Android" },
  { href: "/download/windows", label: "Windows" },
];

export default async function PanelHome() {
  const { staff, pages } = await getPanel();
  return (
    <div className="space-y-8 p-6 md:p-10">
      <header className="space-y-3">
        <p className="hub-kicker">{staff ? tx("Platform") : tx("Business")}</p>
        <h1 className="text-3xl md:text-4xl">{tx(staff ? "Your platform" : "Your business")}</h1>
      </header>
      {pages.length > 0 ? (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {pages.map((page) => (
            <li key={page.href}>
              <Link href={page.href} className="hub-card block h-full p-6 hover:border-[var(--ink)]">
                <h2 className="text-xl">{tx(page.label)}</h2>
                {page.hint && <p className="hub-muted mt-2">{tx(page.hint)}</p>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <section className="hub-card max-w-xl space-y-5 p-6">
          <p>{tx("There are no web pages for your business here yet. Your Sticks and your work are in the Sticks app.")}</p>
          <div className="flex flex-wrap gap-3">
            {DOWNLOADS.map(({ href, label }) => (
              <a key={href} href={href} className="hub-btn">
                {label}
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
