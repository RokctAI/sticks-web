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

// Files go to the phone's own share menu, or are downloaded where a browser has none (templates/app/lib/share-files.ts).
// Run: node --test base/nextjs/tests/share-files.test.mts

import assert from "node:assert/strict";
import test from "node:test";

import { canShareFiles, shareFiles } from "../templates/app/lib/share-files.ts";

const files = [new File(["a"], "INV-1-1.png", { type: "image/png" }), new File(["b"], "INV-1-2.png", { type: "image/png" })];

/** A browser whose share menu answers with what share does; null: one without that menu. */
function browser(share: (() => Promise<void>) | null) {
  const saw = { shared: [] as unknown[], downloaded: [] as string[] };
  const nav = share ? { canShare: () => true, share: (what: unknown) => (saw.shared.push(what), share()) } : {};
  Object.defineProperty(globalThis, "navigator", { value: nav, configurable: true });
  (globalThis as Record<string, unknown>).document = {
    createElement: () => ({ download: "", click() { saw.downloaded.push(this.download); }, remove() {} }),
    body: { append() {} },
  };
  return saw;
}
const fails = (name: string) => async () => { throw Object.assign(new Error(name), { name }); };

test("a phone's menu gets all of them, with the words", async () => {
  const saw = browser(async () => {});
  assert.equal(canShareFiles(files), true);
  assert.equal(await shareFiles(files, { title: "Invoice INV-1" }), "shared");
  assert.deepEqual(saw, { shared: [{ files, title: "Invoice INV-1" }], downloaded: [] });
});

test("without that menu each is downloaded", async () => {
  const saw = browser(null);
  assert.equal(canShareFiles(files), false);
  assert.equal(await shareFiles(files), "downloaded");
  assert.deepEqual(saw.downloaded, ["INV-1-1.png", "INV-1-2.png"]);
});

test("a menu that is closed is no fault, a press that is too long ago is asked again, and anything else is said", async () => {
  browser(fails("AbortError"));
  assert.equal(await shareFiles(files), "closed");
  browser(fails("NotAllowedError"));
  assert.equal(await shareFiles(files), "press again");
  browser(fails("DataError"));
  await assert.rejects(shareFiles(files));
});
