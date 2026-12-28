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

// The card above every signed-in page of a business whose plan is no longer
// paid, with the way to pay (queue items 498 and 815). The hub sends the link,
// only for a plan that is paid on the web; Google Play has its own page. It
// opens usesticks.com/card (app/card). A business whose plan is paid sees
// nothing here, so nothing is drawn while it loads.

import Link from "next/link";

import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";
import { platformCall } from "@/app/services/base/platform-gateway";
import { HiddenEmail } from "@/components/custom/hidden-email.client";
import { STICKS_HELP } from "@/components/custom/landing/sticks-landing-config";

import { dayInFull } from "./home-format";
import { payAgainPath, standingWords } from "./pay-words";
import { getUnpaid, type Unpaid } from "./unpaid";

/** A cancelled plan that still runs for some days can be paid again before it stops. */
async function running(): Promise<string | null> {
  try {
    const plan = await platformCall<{ pay_url?: string | null } | null>("tenant.api.get_subscription_details", {}, { throwOnError: true });
    return payAgainPath(plan?.pay_url);
  } catch (e) {
    console.error("the business's plan was not read", e);
    return null;
  }
}

/** The one thing that opens the business again. */
export function PayButton({ unpaid }: { unpaid: Pick<Unpaid, "by_hand" | "pay"> }) {
  if (unpaid.by_hand) {
    return (
      <HiddenEmail {...STICKS_HELP} className="hub-btn">
        {tx("Write to us")}
      </HiddenEmail>
    );
  }
  return unpaid.pay ? (
    <a href={unpaid.pay} className="hub-btn">
      {tx("Pay again")}
    </a>
  ) : null;
}

export async function PayAgain() {
  const stopped = await getUnpaid();
  const unpaid = stopped ?? { by_hand: false, closes_on: null, deletes_on: null, cleared: false, can_export: false, pay: await running() };
  if (!stopped && !unpaid.pay) return null;
  const { title, words, day } = standingWords(unpaid);
  const fill = (text: string) => tx(text).replace("{day}", day ? dayInFull(day, currentLocale()) : "");
  return (
    <section className="pay-again">
      <div className="hub-card">
        <div>
          <h2>{fill(title)}</h2>
          <p className="hub-muted">{fill(words)}</p>
        </div>
        <div className="pay-again-do">
          <PayButton unpaid={unpaid} />
          {unpaid.can_export && !unpaid.closes_on && <Link href="/handson/export">{tx("Export your data")}</Link>}
        </div>
      </div>
    </section>
  );
}

/** In the place of something an unpaid business can't do: why, and the way to pay. */
export function PayFirst({ unpaid, words }: { unpaid: Unpaid; words: string }) {
  return (
    <div className="hub-card work-none">
      <p>{tx(unpaid.by_hand ? "Your plan is on hold. Write to us to open it again." : words)}</p>
      <PayButton unpaid={unpaid} />
    </div>
  );
}
