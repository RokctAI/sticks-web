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

// The platform's part of the signed-in home (Ray 2026-12-22, "Build it"):
// businesses, errors and servers as small cards, a server that is down or a
// new error when no Stick is asking anything, and what is left with each
// supplier. It joins the home through one line in agent_sdk's
// app/handson/home-parts.ts, which asks it only for the people who run the
// platform; the hub refuses every call behind it to anyone else.

import { cache, type ReactNode } from "react";
import { RiCheckLine } from "@remixicon/react";

import { sticksHome } from "@/app/handson/engine";
import { count, dayMonth, money, monthName } from "@/app/handson/home-format";
import type { HomePart } from "@/app/handson/home-parts";
import { FigureCard, HomeRows, type Figure } from "@/app/handson/home-view";
import { currentLocale } from "@/app/lib/i18n";
import { tx } from "@/app/lib/i18n/phrases";
import { ErrorBoardService } from "@/app/services/control/errors";
import { FleetService } from "@/app/services/control/fleet";
import { anthropicLeft, noNumbers, numbersToGet, PlatformHomeService, type PhoneStock, type PlatformHome } from "@/app/services/control/platform-home";

import { BalanceForm } from "./balance-form";

import "./home-part.css";

const ERRORS = "/handson/control/errors";
const FLEET = "/handson/control/fleet";

const readHome = cache(() => PlatformHomeService.home());
const readErrors = cache(() => ErrorBoardService.board());
const readFleet = cache(() => FleetService.board());

/** One figure each: one that can't be read leaves only its own card out. */
async function got<T>(what: string, read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch (e) {
    console.error(`the platform's home did not read ${what}`, e);
    return null;
  }
}

const n = (words: string, value: number | string) => tx(words).replace("{n}", typeof value === "number" ? count(value) : value);

async function figures(): Promise<Figure[]> {
  const [home, errors, fleet] = await Promise.all([got("businesses", readHome), got("errors", readErrors), got("servers", readFleet)]);
  const out: Figure[] = [];
  if (home) {
    const { total, joined, months } = home.businesses;
    // The line starts at the first business, not at months with none.
    const from = Math.max(months.findIndex((m) => m.total > 0), 0);
    const shown = months.slice(from);
    out.push({
      label: tx("Businesses"),
      value: count(total),
      note: joined ? n("{n} joined this month", joined) : tx("none joined this month"),
      line: shown.length > 1
        ? { points: shown.map((m) => m.total), from: monthName(shown[0].month, currentLocale()), to: monthName(shown[shown.length - 1].month, currentLocale()) }
        : undefined,
    });
  }
  if (errors) {
    out.push({
      label: tx("Errors in 24 hours"),
      value: count(errors.errors_24h),
      note: errors.errors_24h === 0 ? tx("all quiet") : errors.tenants_affected === 1 ? tx("in 1 business") : n("in {n} businesses", errors.tenants_affected),
      href: ERRORS,
    });
  }
  if (fleet && fleet.servers.length > 0) {
    const up = fleet.servers.filter((s) => s.red === 0).length;
    const behind = fleet.dockers.filter((d) => (d.settings_revision_applied ?? 0) < (d.settings_revision_desired ?? 0)).length;
    out.push({
      label: tx("Servers running"),
      value: tx("{up} of {all}").replace("{up}", count(up)).replace("{all}", count(fleet.servers.length)),
      note: up < fleet.servers.length ? tx("look at it now") : behind ? tx("an update is on its way") : tx("up to date"),
      href: FLEET,
    });
  }
  return out;
}

async function attention() {
  const [errors, fleet] = await Promise.all([got("errors", readErrors), got("servers", readFleet)]);
  const down = fleet?.servers.find((s) => s.red > 0);
  if (down) return { title: tx("The server {name} isn't answering").replace("{name}", down.name), note: tx("Your servers"), href: FLEET, go: tx("Look at it") };
  const fresh = errors?.rows.find((r) => !r.seen);
  if (fresh) {
    const times = fresh.times === 1 ? tx("A new error came up once") : n("A new error came up {n} times", fresh.times);
    return { title: times, note: tx("Errors"), href: ERRORS, go: tx("Look at it") };
  }
  return null;
}

function Supplier({ name, enough, children }: { name: string; enough: boolean | null; children: ReactNode }) {
  return (
    <li className="hub-card">
      <p className="home-verdict">
        {enough !== null && (
          <span className={enough ? "home-enough" : "home-count"}>
            {enough && <RiCheckLine className="h-4 w-4" />}
            {tx(enough ? "Enough" : "Running short")}
          </span>
        )}
        <b>{name}</b>
      </p>
      {children}
    </li>
  );
}

function PhoneNumbers({ stock }: { stock: PhoneStock }) {
  const get = numbersToGet(stock);
  const codes = stock.codes;
  if (noNumbers(stock)) {
    return (
      <Supplier name={tx("Phone numbers")} enough={null}>
        <p className="home-have">{tx("No numbers here yet")}</p>
        <p className="hub-muted home-note">{tx("They come in from PortaOne once it is connected.")}</p>
      </Supplier>
    );
  }
  return (
    <Supplier name={tx("Phone numbers")} enough={!stock.short}>
      <p className="home-have">
        {!get
          ? n("{n} free", stock.free)
          : get.code
            ? n("Get {n} more for {code}", get.n).replace("{code}", get.code)
            : n("Get {n} more", get.n)}
      </p>
      <p className="hub-muted home-note">
        {n("{n} free", stock.free)}, {stock.waiting === 0 ? tx("no business is waiting for one") : stock.waiting === 1 ? tx("1 business still has to get one") : n("{n} businesses still have to get one", stock.waiting)}
      </p>
      {codes.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>{tx("Code")}</th>
              <th>{tx("Free")}</th>
              <th>{tx("Waiting")}</th>
            </tr>
          </thead>
          <tbody>
            {codes.map((c) => (
              <tr key={c.code} className={c.free < c.waiting ? "is-short" : undefined}>
                <td>
                  {c.code} <span>{c.place}</span>
                </td>
                <td>{count(c.free)}</td>
                <td>{count(c.waiting)}</td>
              </tr>
            ))}
            {stock.waiting_anywhere > 0 && (
              <tr>
                <td>{tx("Any code")}</td>
                <td />
                <td>{count(stock.waiting_anywhere)}</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
      {get && <p className="home-todo">{get.code ? tx("Ask BizVoIP for {codes} numbers now").replace("{codes}", get.codes.join(", ")) : tx("Ask BizVoIP for more numbers now")}</p>}
    </Supplier>
  );
}

function Anthropic({ home, spent }: { home: PlatformHome; spent: number | null }) {
  const typed = home.anthropic;
  if (!typed) {
    return (
      <Supplier name="Anthropic" enough={null}>
        <p className="hub-muted home-note">{tx("Type in the balance once, and what your Sticks use comes off it by itself.")}</p>
        <BalanceForm typed={false} />
      </Supplier>
    );
  }
  const day = dayMonth(typed.typed_at, currentLocale());
  const note = tx("You typed in {usd} on {day}").replace("{usd}", money(typed.usd, "USD")).replace("{day}", day);
  if (spent === null) {
    return (
      <Supplier name="Anthropic" enough={null}>
        <p className="hub-muted home-note">{tx("What your Sticks used since then couldn't be read.")}</p>
        <BalanceForm typed note={note} />
      </Supplier>
    );
  }
  const { left, enough, share } = anthropicLeft(typed, spent, home.credits_left_usd);
  return (
    <Supplier name="Anthropic" enough={enough}>
      <p className="home-have">{tx("{usd} left").replace("{usd}", money(left, "USD"))}</p>
      <p className="hub-muted home-note">
        {home.credits_left_usd !== null
          ? tx("Users can still use {usd} this month").replace("{usd}", money(home.credits_left_usd, "USD"))
          : tx("{usd} used since {day}").replace("{usd}", money(spent, "USD")).replace("{day}", day)}
      </p>
      <div className="home-meter" aria-hidden="true">
        <i style={{ width: `${share}%` }} />
      </div>
      <BalanceForm typed note={note} />
    </Supplier>
  );
}

/** What customers paid for their plans: this month in rand, other money beside it, and the months before. */
function Plans({ plans }: { plans: NonNullable<PlatformHome["plans"]> }) {
  const locale = currentLocale();
  const rand = plans.this_month.find((m) => m.currency === "ZAR");
  const payments = plans.this_month.reduce((sum, m) => sum + m.payments, 0);
  const others = plans.this_month.filter((m) => m.currency !== "ZAR").map((m) => money(m.total, m.currency));
  const note = payments === 0 ? tx("no payments yet") : payments === 1 ? tx("from 1 payment") : n("from {n} payments", payments);
  // The line starts at the first money, not at months with none, and there is none before that.
  const first = plans.months.findIndex((m) => m.total !== 0);
  const shown = first < 0 ? [] : plans.months.slice(first);
  return (
    <HomeRows title={tx("Your plans")}>
      <div className="home-plans">
        <FigureCard
          label={tx("Paid by customers this month")}
          value={money(rand?.total ?? 0, "ZAR")}
          note={others.length ? tx("and {money}, {payments}").replace("{money}", others.join(", ")).replace("{payments}", note) : note}
          line={shown.length > 1 ? { points: shown.map((m) => m.total), from: monthName(shown[0].month, locale), to: monthName(shown[shown.length - 1].month, locale) } : undefined}
        />
      </div>
    </HomeRows>
  );
}

async function section() {
  const [home, stock] = await Promise.all([got("suppliers", readHome), got("phone numbers", () => PlatformHomeService.phoneStock())]);
  if (!home && !stock) return null;
  const plans = home?.plans && <Plans plans={home.plans} />; // a hub that has no figure shows no R0
  const sticks = home?.anthropic ? await sticksHome(home.anthropic.typed_at) : null;
  const spent = sticks && typeof sticks !== "string" ? (sticks.platform?.claude_spent_usd ?? null) : null;
  const verdicts = [stock && !stock.short, home?.anthropic && spent !== null ? anthropicLeft(home.anthropic, spent, home.credits_left_usd).enough : null];
  const short = verdicts.filter((ok) => ok === false).length;
  return (
    <div className="home-sections">
      {plans}
      <HomeRows title={tx("Your suppliers")} note={short ? n("{n} running short", short) : verdicts.every(Boolean) ? tx("Enough for everyone") : undefined}>
        <ul className="home-suppliers">
          {stock && <PhoneNumbers stock={stock} />}
          {home && <Anthropic home={home} spent={spent} />}
        </ul>
      </HomeRows>
    </div>
  );
}

const part: HomePart = { figures, attention, section };
export default part;
