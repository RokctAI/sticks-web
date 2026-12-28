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

// The platform's part of the signed-in home on usesticks.com (queue item 480):
// what is left with each supplier, who may type a balance, and the words.

import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

const g = globalThis as any;
const { anthropicLeft, anthropicSpent, anthropicTrouble, engineFrom, noNumbers, numbersToGet, PlatformHomeService } = await import("../templates/app/services/control/platform-home.ts");
const { typeBalance } = await import("../templates/app/actions/handson/control/home/balance.ts");

const stock = (codes: [string, number, number][], anywhere = 0) => {
  const free = codes.reduce((sum, c) => sum + c[1], 0), waiting = codes.reduce((sum, c) => sum + c[2], anywhere);
  return {
    free, waiting, waiting_anywhere: anywhere,
    short: free < waiting || codes.some((c) => c[1] < c[2]),
    codes: codes.map(([code, f, w]) => ({ code, place: "", free: f, waiting: w })),
  };
};

test("numbers to get: the shortest code first, any code when only the total is short, none when there are enough", () => {
  assert.deepEqual(numbersToGet(stock([["010", 1, 3], ["031", 0, 1], ["015", 8, 1]])), { n: 2, code: "010", codes: ["010", "031"] });
  assert.deepEqual(numbersToGet(stock([["010", 1, 1]], 2)), { n: 2, code: null, codes: [] });
  assert.equal(numbersToGet(stock([["010", 5, 1]])), null);
});

test("an empty list nobody waits for is no list yet, not enough numbers", () => {
  assert.equal(noNumbers(stock([])), true);
  assert.equal(noNumbers(stock([], 1)), false);
  assert.equal(noNumbers(stock([["010", 5, 0]])), false);
});

test("what is left at Anthropic, and a verdict only where there is something to compare with", () => {
  assert.deepEqual(anthropicLeft({ usd: 500 }, 80, 185), { left: 420, enough: true, share: 44 });
  assert.deepEqual(anthropicLeft({ usd: 200 }, 80, 185), { left: 120, enough: false, share: 100 });
  assert.deepEqual(anthropicLeft({ usd: 500 }, 80, null), { left: 420, enough: null, share: 16 });
  assert.equal(anthropicLeft({ usd: 500 }, 420, null).enough, false);
  assert.deepEqual(anthropicLeft({ usd: 50 }, 80, null), { left: 0, enough: false, share: 100 });
  assert.deepEqual(anthropicLeft({ usd: 0 }, 0, 0), { left: 0, enough: false, share: 0 });
});

test("Anthropic's own count comes off first and the engine's only from where it ends", () => {
  const typed_at = "2026-12-20T10:30:45Z", upto = "2026-12-22T15:00:00Z";
  const real = { state: "ok" as const, usd: 12.34, upto };
  assert.equal(engineFrom({ typed_at, real }), upto);
  assert.equal(anthropicSpent({ real }, 0.1), 12.44);
  assert.equal(anthropicSpent({ real }, null), 12.34); // the engine didn't answer: the real count still counts
  // Nothing read yet, no key, or an older hub: as before, everything from the engine.
  for (const typed of [{ typed_at }, { typed_at, real: { state: "none" as const, usd: null, upto: null } }]) {
    assert.equal(engineFrom(typed), typed_at);
    assert.equal(anthropicSpent(typed, 5), 5);
    assert.equal(anthropicSpent(typed, null), null);
  }
});

test("a refused key is said at once, no answer only once the count is old", () => {
  const now = new Date("2026-12-23T15:00:00Z");
  const at = (state: any, upto: string | null) => anthropicTrouble({ state, usd: upto ? 1 : null, upto }, now);
  assert.equal(at("refused", "2026-12-22T15:00:00Z"), "refused");
  assert.equal(at("no_access", null), "no_access");
  assert.equal(at("no_answer", "2026-12-22T15:00:00Z"), null);
  assert.equal(at("no_answer", "2026-12-20T14:00:00Z"), "no_answer");
  assert.equal(at("no_answer", null), "no_answer");
  for (const state of ["ok", "wait", "none"]) assert.equal(at(state, null), null);
});

test("a hub with no phone line has no phone numbers to show; any other failure is one", async () => {
  const before = PlatformHomeService.caller;
  try {
    PlatformHomeService.caller = async () => { throw Object.assign(new Error("no"), { status: 404 }); };
    assert.equal(await PlatformHomeService.phoneStock(), null);
    PlatformHomeService.caller = async () => { throw Object.assign(new Error("no"), { status: 500 }); };
    await assert.rejects(PlatformHomeService.phoneStock());
  } finally {
    PlatformHomeService.caller = before;
  }
});

test("only the people who run the platform type a balance, and only an amount", async () => {
  const asked: unknown[] = [];
  const before = PlatformHomeService.caller;
  PlatformHomeService.caller = async (cmd: string, args = {}) => void asked.push([cmd, args]);
  const type = (usd: string) => {
    const form = new FormData();
    form.set("usd", usd);
    return typeBalance({}, form);
  };
  try {
    g.__user = { siteName: "https://acme.example.invalid", roles: ["System Manager", "Administrator"], sdks: "*" };
    assert.equal((await type("500")).problem, "Not allowed.");
    g.__user = { siteName: "https://platform.example.invalid", platformAdmin: true, roles: [] };
    assert.ok((await type("lots")).problem);
    assert.deepEqual(asked, []);
    assert.ok((await type("$1,420.50")).saved);
    assert.deepEqual(asked, [["control:supplier_balance_set", { supplier: "anthropic", usd: "1420.50" }]]);
  } finally {
    PlatformHomeService.caller = before;
  }
});

test("every word of it has its Afrikaans", () => {
  const read = (path: string) => readFileSync(new URL(`../templates/app/${path}`, import.meta.url), "utf8");
  const book = JSON.parse(read("lib/i18n/sdk/control.json")).af.__phrases;
  const files = ["handson/control/home-part.tsx", "handson/control/balance-form.tsx"];
  const words = files.flatMap((f) => [...read(f).matchAll(/\b(?:tx|n)\(((?:"[^"]*"|[^()"])*?)[),]/g)].flatMap((m) => [...m[1].matchAll(/"([^"]+)"/g)].map((w) => w[1])));
  words.push(...[...read("actions/handson/control/home/balance.ts").matchAll(/problem: "([^"]+)"/g)].map((m) => m[1]));
  assert.ok(words.length > 40, String(words.length));
  assert.deepEqual(words.filter((w) => !(w in book)), []);
});
