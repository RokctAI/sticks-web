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

// The export of a business whose plan has stopped (Ray 2026-12-23: "Exporting
// deletes a suspended account. Warn them."; agent queue item 815). It is the
// way to leave: the page says what goes, the owner types the business's name,
// and the server does the rest. Paying before the last day stops it.

import { redirect } from "next/navigation";

import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";

import { dayInFull } from "../home-format";
import { getPanel } from "../person";
import { getUnpaid, type Unpaid } from "../unpaid";
import { WorkHead } from "../work/parts";
import { ExportForm } from "./export-form";

function Asked({ unpaid }: { unpaid: Unpaid }) {
  const day = dayInFull(unpaid.closes_on!, currentLocale());
  return (
    <section className="hub-card work-card" role="status">
      <h2>{tx("Your export is on its way")}</h2>
      <p>{tx("We email it to {email}. The link in it works until {day}.").replace("{email}", unpaid.email).replace("{day}", day)}</p>
      <p>
        {tx(unpaid.by_hand ? "After {day} your account closes and everything is deleted. Write to us before then if you want to stay." : "After {day} your account closes and everything is deleted. Pay before then and nothing is deleted.").replace("{day}", day)}
      </p>
    </section>
  );
}

export default async function ExportPage() {
  await getPanel(); // signed in, or on to the sign-in page
  const unpaid = await getUnpaid();
  if (!unpaid?.can_export) redirect("/handson");
  return (
    <div className="work">
      <WorkHead title={tx("Export your data")} back={{ href: "/handson", label: "Home" }} />
      <div className="work-form">
        {unpaid.closes_on ? (
          <Asked unpaid={unpaid} />
        ) : (
          <>
            <section className="hub-card work-card">
              <h2>{tx("This closes your account")}</h2>
              <p>{tx("It deletes everything, your Sticks and their chats too. Your Sticks and chats aren't in the export.")}</p>
              <ul className="work-points">
                <li>{tx("In the export: your customers, products, quotes, invoices, payments and files, as sheets that open in Excel.")}</li>
                <li>{tx("We email you a link that works for 7 days. After that everything is deleted.")}</li>
                <li>{tx(unpaid.by_hand ? "Want to stay? Write to us within the 7 days." : "Changed your mind? Pay within the 7 days and nothing is deleted.")}</li>
              </ul>
            </section>
            <ExportForm business={unpaid.business} />
          </>
        )}
      </div>
    </div>
  );
}
