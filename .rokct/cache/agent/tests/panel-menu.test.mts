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

// Which panel pages a person sees on usesticks.com. Staged and run by
// test_sticks_panel.py, with base_sdk's sdk-access stood in for (./sdk-access.ts).

import { strict as assert } from "node:assert";
import { describe, it } from "node:test";

import { currentPage, isPlatformPage, pagesFor } from "./menu.ts";

const PAGES = [
  { href: "/handson/control/fleet", label: "Fleet" },
  { href: "/handson/control/errors", label: "Errors" },
  { href: "/handson/all/crm/dashboard", label: "CRM" },
  { href: "/handson/all/accounting/accounts", label: "Accounting" },
];
const seen = (person: Parameters<typeof pagesFor>[1]) => pagesFor(PAGES, person).map((p) => p.label);

describe("the panel's menu", () => {
  it("shows a business only its own plan's pages, and never a platform page", () => {
    const business = { staff: false, platformAdmin: false };
    assert.deepEqual(seen({ ...business, sdks: ["crm"] }), ["CRM"]);
    assert.deepEqual(seen({ ...business, sdks: ["crm", "control"] }), ["CRM"]);
    assert.deepEqual(seen({ ...business, sdks: "*" }), ["CRM", "Accounting"]);
    assert.deepEqual(seen({ ...business, sdks: [] }), []);
  });

  it("shows a platform administrator the platform's pages, and no business's", () => {
    assert.deepEqual(seen({ staff: true, platformAdmin: true, sdks: "*" }), ["Fleet", "Errors"]);
  });

  it("shows today's hub staff both, since the hub is their own business too", () => {
    assert.deepEqual(seen({ staff: true, platformAdmin: false, sdks: "*" }), ["Fleet", "Errors", "CRM", "Accounting"]);
  });

  it("knows a platform page by its address, not by a look-alike", () => {
    assert.equal(isPlatformPage("/handson/control"), true);
    assert.equal(isPlatformPage("/handson/controlled"), false);
  });

  it("marks the page that is open, also on a page below it", () => {
    assert.equal(currentPage(PAGES, "/handson/control/fleet/docker-1"), "/handson/control/fleet");
    assert.equal(currentPage(PAGES, "/handson"), null);
    assert.equal(currentPage([...PAGES, { href: "/handson/control", label: "x" }], "/handson/control/errors"), "/handson/control/errors");
  });
});
