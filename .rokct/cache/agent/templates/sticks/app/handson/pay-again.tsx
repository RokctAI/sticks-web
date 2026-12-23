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

// The line above every signed-in page of a business whose plan is no longer
// paid, with the way to pay (queue item 498). The hub sends the link with the
// plan, only for a plan that is paid on the web; Google Play has its own page.
// It opens usesticks.com/card (app/card). A business whose plan is paid sees
// nothing here, so nothing is drawn while it loads.

import { tx } from "@/app/lib/i18n/phrases";
import { platformCall } from "@/app/services/base/platform-gateway";

/** The link, when it is one of this site's own pages. */
export function payAgainPath(url: unknown): string | null {
  if (typeof url !== "string" || !URL.canParse(url)) return null;
  const { pathname, search } = new URL(url);
  return pathname === "/card" && search.startsWith("?t=") ? pathname + search : null;
}

export async function PayAgain() {
  let href: string | null = null;
  try {
    const plan = await platformCall<{ pay_url?: string | null } | null>("tenant.api.get_subscription_details", {}, { throwOnError: true });
    href = payAgainPath(plan?.pay_url);
  } catch (e) {
    console.error("the business's plan was not read", e);
  }
  if (!href) return null;
  return (
    <section className="px-6 pt-6 md:px-10 md:pt-10">
      <div className="hub-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="text-xl">{tx("Your plan isn't paid")}</h2>
          <p className="hub-muted mt-1">{tx("Pay again to keep your business open.")}</p>
        </div>
        <a href={href} className="hub-btn">
          {tx("Pay again")}
        </a>
      </div>
    </section>
  );
}
