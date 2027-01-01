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

// The chat on usesticks.com, registered with base_sdk (components/custom/landing/site-chat.ts, docs/site-chat.md there).
// Ray 2026-12-26: "Chat is needed for my businesses. Sticks, cortex, Polaris and supacharge", "Yes, build it".
//
// What the Stick knows is what the page says: the words come from sticks-landing-config.ts, the plans and prices from the
// hub as the page reads them. The page's example names, asks and feeds are left out: nobody should be told about "Thandi".

import { type SiteChatConfig, type SiteChatFacts, wordsOf } from "@/components/custom/landing/site-chat";
import {
  moneyText,
  STICKS_APPS,
  STICKS_ASK_AD,
  STICKS_BETWEEN,
  STICKS_DOWNLOAD,
  STICKS_HERO,
  STICKS_HOW,
  STICKS_MEET,
  STICKS_META,
  STICKS_PRICING,
  STICKS_RULES,
  STICKS_UNDER,
  fill,
} from "./sticks-landing-config";
import { chromeHref, type Downloads } from "./sticks-sources";
import type { SticksPlan } from "./sticks-sources.server";

/** The page's prices in words: each plan by the month and by the year, in dollars and in the rand it shows in South Africa. */
export function planLines(plans: readonly SticksPlan[], randToADollar?: number): string[] {
  const money = (cost: number, p: SticksPlan) =>
    p.currency === "USD" && randToADollar ? `${moneyText(cost, "USD")} (${moneyText(Math.round(cost * randToADollar), "ZAR")})` : moneyText(cost, p.currency);
  return plans.map((p) => {
    const prices = [`${money(p.cost, p)} a month`, ...(p.year ? [`or ${money(p.year.cost, p)} a year`] : [])];
    const more = [
      ...(p.trialDays > 0 ? [fill(STICKS_PRICING.trial, { days: String(p.trialDays) })] : []),
      ...(p.free ? [] : [STICKS_PRICING.shared]),
      ...(p.storageGb !== null ? [fill(STICKS_PRICING.storage, { gb: String(p.storageGb) })] : []),
      ...(p.tenders ? [STICKS_PRICING.tenders] : []),
      ...(p.delivery ? [STICKS_PRICING.delivery] : []),
    ];
    return `${p.name}: ${p.free ? "free" : prices.join(" ")}. ${more.join(". ")}.`;
  });
}

export function sticksFacts(plans: readonly SticksPlan[], randToADollar: number | undefined, downloads: Pick<Downloads, "state">): SiteChatFacts {
  const { items, ...under } = STICKS_UNDER;
  return {
    facts: [
      STICKS_META.description,
      STICKS_HERO.lede,
      "",
      "WHAT A STICK CAN BE HIRED FOR",
      ...STICKS_MEET.roles.map((r) => `${r.role}: ${r.duty} In a normal week: ${r.week.join("; ")}.`),
      "",
      "HOW IT WORKS",
      ...STICKS_HOW.steps.map((s, i) => `${i + 1}. ${s.title}: ${s.body}`),
      `${STICKS_ASK_AD.title} ${STICKS_ASK_AD.body}`,
      ...STICKS_RULES.rules.map((r) => `${r.title}: ${r.body}`),
      ...STICKS_BETWEEN.lines.filter((l) => l.never).map((l) => `${l.title}: ${l.body}`),
      ...wordsOf(under),
      ...items.map((i) => `${i.title}: ${i.body}`),
      `${STICKS_APPS.title} ${STICKS_APPS.body} Among them: ${STICKS_APPS.apps.map((a) => a.name).join(", ")}, ${fill(STICKS_APPS.more, { count: STICKS_APPS.count })}.`,
      "",
      "PLANS AND PRICES",
      STICKS_PRICING.body,
      ...(plans.length ? planLines(plans, randToADollar) : ["The prices can't be read at the moment. The Pricing part of the page shows them."]),
      ...(plans.length && randToADollar ? ["The page shows each price in the visitor's own money; the rand prices here are what it shows in South Africa today."] : []),
      "A visitor signs up under Sign up, at the top of the page, and picks a plan there.",
      "",
      "THE APP",
      downloads.state === "none" ? STICKS_DOWNLOAD.soonNote : "The Sticks app is for Android and Windows. The buttons to get it are at the top and at the foot of the page.",
      ...(chromeHref() ? ["There is a Chrome extension too, Teach a Stick."] : []),
      "",
      "TENDERS AND FUNDING",
      "The Funding page of the website lists every open tender, grant and funder. It is free to browse.",
      "The help address stands at the foot of the page.",
    ].join("\n"),
    rules: [
      "Give a price in dollars, or in rand when the visitor writes about rand or South Africa, exactly as listed. Never work out another currency.",
      "Don't say when something new comes out, and don't promise that a Stick can do something the website doesn't name.",
      "Somebody who has an account and needs help with it: offer a person, you can't see accounts.",
    ],
  };
}

const STICKS_SITE_CHAT: SiteChatConfig = {
  site: "usesticks.com",
  business: "Sticks",
  greeting: "Hi, I'm {name}, an AI. Ask me about Sticks, the plans or the prices.",
  note: "Answers come from this website.",
  link: { label: "See all prices", href: "/#pricing" },
  look: {
    button: "#1C1C1C",
    onButton: "#F6F5F2",
    panel: "#FFFFFF",
    ground: "#F6F5F2",
    accent: "#2F7D50",
    onAccent: "#FFFFFF",
    theirs: "#ECEAE4",
    ink: "#1C1C1C",
    soft: "#5F5B53",
    line: "#D6D3CB",
    font: "var(--font-stx-body, Nunito), system-ui, sans-serif",
  },
  darkLook: {
    button: "#F3F1EC",
    onButton: "#141414",
    panel: "#1D1C1B",
    ground: "#141414",
    accent: "#34814F",
    onAccent: "#FFFFFF",
    theirs: "#2A2826",
    ink: "#F3F1EC",
    soft: "#B4AFA5",
    line: "#3A3733",
  },
  facts: async () => {
    const { loadDownloads, loadPriceRates, loadSticksPlans } = await import("./sticks-sources.server");
    const [plans, rates, downloads] = await Promise.all([loadSticksPlans(), loadPriceRates(), loadDownloads()]);
    return sticksFacts(plans, rates.ZA?.currency === "ZAR" ? rates.ZA.fromUsd : undefined, downloads);
  },
};

export default STICKS_SITE_CHAT;
