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

/** 1 200, grouped as the price beside it (sticks-landing-config.ts, moneyText). */
const count = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, "\u00a0");

/**
 * What somebody who pays again gets for the price: "Pro, R447 for a full month. You start with 630 credits today, and 750
 * every month after." (Ray 2026-12-23: "Yes, use these words"). What was used since the payment was missed is already out
 * of the first number, and nothing says so: "it sounds like hey you have debt". So: no more than they will get, and never
 * a minus. Nothing while credits aren't counted. Pure, so tests/pay-again-offer.test.mts runs it on its own.
 */
export function payAgainOffer(
  info: { plan: string; cycle: string; credits?: number; credits_today?: number },
  price: string,
  say: (words: string) => string,
): string {
  const { credits, credits_today: today } = info;
  if (!credits || today === undefined) return "";
  return [say(info.cycle === "Yearly" ? "{plan}, {price} for a full year." : "{plan}, {price} for a full month."), say("You start with {today} credits today, and {month} every month after.")]
    .join(" ")
    .replace("{plan}", info.plan)
    .replace("{price}", price)
    .replace("{today}", count(today))
    .replace("{month}", count(credits));
}
