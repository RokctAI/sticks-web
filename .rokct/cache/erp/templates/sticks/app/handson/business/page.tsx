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

// /handson/business: what the papers know about the business itself. For now
// that is its VAT number (Ray 2026-12-20: "Vat we need vat number"): without
// one no quote or invoice has VAT on it. And where customers pay, which stands
// on every invoice (agent queue item 1168). And the way to bring its lists over
// from another system (1082). And its logo (Ray 2027-01-01) and address (1218).

import { Suspense } from "react";
import Link from "next/link";

import { tx } from "@/app/lib/i18n/phrases";

import { mayBringOver, readBusiness, readOwnAddress, readOwnBank, readOwnLogo } from "../books/books";
import { PayFirst } from "../pay-again";
import { getPanel } from "../person";
import { getUnpaid } from "../unpaid";
import { dayOf } from "../work/when";
import { Facts, WorkDone, WorkHead, WorkLoading, WorkNone } from "../work/parts";
import { REFUSALS } from "../work/result";
import { Address } from "./address";
import { BankAccount } from "./bank-account";
import { Logo, LogoPicture } from "./logo";
import { PaperLine } from "./paper-line";
import { VatNumber } from "./vat-number";

const DONE: Record<string, string> = {
  on: "Saved. New quotes and invoices have VAT on them from now on.",
  changed: "Saved. New quotes and invoices go by it from now on.",
  off: "Saved. New quotes and invoices have no VAT on them from now on.",
  bank: "Saved. Your invoices and reminders say to pay into this account from now on.",
  address: "Saved. Your quotes and invoices show your address from now on.",
  "address-off": "Done. Your new quotes and invoices show no address.",
  logo: "Saved. Your quotes, invoices and emails show your logo from now on.",
  line: "Saved. Pictures of your quotes and invoices say Powered by Sticks.",
  "line-off": "Saved. Pictures of your quotes and invoices no longer say Powered by Sticks.",
  "logo-off": "Done. Your quotes, invoices and emails show your business name.",
};

async function Business({ done }: { done?: string }) {
  const [b, unpaid, logo, bank, bring, own] = await Promise.all([readBusiness(), getUnpaid(), readOwnLogo(), readOwnBank(), mayBringOver(), readOwnAddress()]);
  if (typeof b === "string") return <WorkNone words={REFUSALS[b]} />;
  return (
    <>
      {done && DONE[done] && <WorkDone words={tx(DONE[done])} />}
      <div className="work-record">
        <section className="hub-card work-card">
          <h2>{b.title}</h2>
          <Facts
            facts={[
              { label: "VAT number", value: b.vat_number || tx("none yet") },
              { label: "VAT you add", value: b.vat_rate ? `${b.vat_rate}%` : tx("none") },
              ...(b.vat_from ? [{ label: "Registered for VAT since", value: dayOf(b.vat_from) }] : []),
            ]}
          />
          <p className="hub-muted">
            {tx(b.vat_number ? "VAT is added on top of your prices, and your invoices say Tax Invoice." : "Only a business that is registered for VAT may charge it. Your prices are what your customers pay.")}
          </p>
        </section>
        {unpaid ? <PayFirst unpaid={unpaid} words="Pay again to change this." /> : <VatNumber number={b.vat_number} country={b.country} mayChange={b.can_change} from={b.vat_from} />}
      </div>
      {own && (own.address || own.can_change) && (
        <div className="work-record">
          <section className="hub-card work-card">
            <h2>{tx("Your address")}</h2>
            <p className={own.address ? "whitespace-pre-line" : undefined}>{own.address || tx("none yet")}</p>
            <p className="hub-muted">{tx(own.address ? "It stands on your quotes and invoices. One that you sent already stays as it is." : "Customers see it on your quotes and invoices. A tax invoice above R5,000 has to show it.")}</p>
          </section>
          {own.can_change && <Address key={own.address} address={own.address} />}
        </div>
      )}
      {logo && (logo.version || logo.can_change) && (
        <div className="work-record">
          <section className="hub-card work-card">
            <h2>{tx("Your logo")}</h2>
            {logo.version && <LogoPicture src={`/handson/business/logo?v=${encodeURIComponent(logo.version)}`} />}
            <p className="hub-muted">{tx(logo.version ? "Customers see it on your quotes, invoices and emails." : "Customers see your business name on your quotes, invoices and emails. Add a logo and they see that.")}</p>
          </section>
          {logo.can_change && <Logo key={logo.version} has={!!logo.version} />}
        </div>
      )}
      {typeof logo?.line === "boolean" && <PaperLine on={logo.line} />}
      {bank && (
        <div className="work-record">
          <section className="hub-card work-card">
            <h2>{tx("Where customers pay you")}</h2>
            <Facts
              facts={
                bank.filled_in
                  ? [
                      { label: "Name on the account", value: bank.name },
                      { label: "Bank", value: bank.bank },
                      { label: "Account number", value: bank.number ?? tx("ends in {digits}").replace("{digits}", bank.ending) },
                      ...(bank.branch ? [{ label: "Branch code", value: bank.branch }] : []),
                    ]
                  : [{ label: "Bank account", value: tx("none yet") }]
              }
            />
            <p className="hub-muted">{tx(bank.filled_in ? "Your invoices and reminders say to pay into this account." : "Without it your invoices can't say how to pay.")}</p>
          </section>
          {bank.can_change ? (
            <BankAccount bank={bank} />
          ) : (
            !unpaid && (
              <section className="hub-card work-card">
                <p>{tx("Only the owner of the business can change its bank account.")}</p>
              </section>
            )
          )}
        </div>
      )}
      {bring && (
        <section className="hub-card work-card">
          <h2>{tx("Did you run on another system before?")}</h2>
          <p className="hub-muted">{tx("Bring your customers, suppliers, products and people over from an Excel or CSV file. You look it over before anything is added.")}</p>
          <div className="work-quiet">
            <Link href="/handson/bring">{tx("Bring your lists over")}</Link>
          </div>
        </section>
      )}
    </>
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  await getPanel(); // signed in, or on to the sign-in page
  const { done } = await searchParams;
  return (
    <div className="work">
      <WorkHead title={tx("Your business")} />
      <Suspense key={done} fallback={<WorkLoading />}>
        <Business done={done} />
      </Suspense>
    </div>
  );
}
