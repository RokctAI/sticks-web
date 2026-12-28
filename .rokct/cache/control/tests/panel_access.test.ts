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

// Who can open the platform's pages on usesticks.com (Ray 2026-12-22: a
// business sees only its own pages). The page's layout and every server action
// behind it ask the same question, whoever types the address.

import { test } from "node:test";
import assert from "node:assert/strict";

const PLATFORM = "https://platform.example.invalid";
const g = globalThis as any;

const { default: PlatformPagesLayout } = await import("../templates/app/handson/control/layout.ts");
const errors = await import("../templates/app/actions/handson/control/errors/errors.ts");
const switches = await import("../templates/app/actions/handson/control/feature-switches/feature-switches.ts");
const fleet = await import("../templates/app/actions/handson/control/fleet/fleet.ts");
const fleetActions = await import("../templates/app/actions/handson/control/fleet/fleet-actions.ts");

const ADMINISTRATOR = { siteName: PLATFORM, platformAdmin: true, roles: [] };
// A business's own administrator is a System Manager as well, inside the business.
const BUSINESS = { siteName: "https://acme.example.invalid", roles: ["System Manager", "Administrator"], sdks: "*" };
const NOBODY = [BUSINESS, { ...BUSINESS, sdks: ["control"] }, { siteName: PLATFORM, roles: ["Customer"] }, null];

function as(user: unknown, answer?: (cmd: string) => unknown) {
  g.__user = user;
  g.__calls = [];
  g.__answer = answer;
}

test("a platform page opens for the platform's administrator and is not there for a business", async () => {
  as(ADMINISTRATOR);
  assert.equal(await PlatformPagesLayout({ children: "page" }), "page");
  for (const user of NOBODY) {
    as(user);
    await assert.rejects(PlatformPagesLayout({ children: "page" }), /NEXT_NOT_FOUND/);
  }
});

test("no action behind a platform page asks the hub anything for a business", async () => {
  for (const user of NOBODY) {
    as(user, () => ({ rows: [{ secret: 1 }] }));
    assert.deepEqual((await errors.getErrorBoard()).data.rows, []);
    assert.equal((await errors.markErrorSeen("fp")).success, false);
    assert.deepEqual((await switches.getFeatureSwitches()).data.plans, []);
    assert.equal((await switches.setPlanFeature("Pro", "operator", true)).success, false);
    assert.equal((await switches.setTenantFeature("SUB-1", "operator", "On")).success, false);
    await assert.rejects(fleet.getFleet());
    await assert.rejects(fleet.getDockerDetail("d1"));
    await assert.rejects(fleet.getServerAgents());
    await assert.rejects(fleet.getFleetPage());
    assert.equal(await fleetActions.canRunFleetActions(), false);
    assert.equal((await fleetActions.runFleetAction("docker_stop", { docker_id: "d1" })).ok, false);
    assert.deepEqual(g.__calls, []);
  }
});

test("the administrator's calls go to the platform's own address", async () => {
  as(ADMINISTRATOR, () => ({ dockers: [], servers: [{ name: "s1" }] }));
  assert.deepEqual((await fleet.getFleet()).data.servers.map((s: any) => s.name), ["s1"]);
  assert.deepEqual(g.__calls, [
    { cmd: "control:fleet_board", args: {}, options: { baseUrl: PLATFORM, throwOnError: true } },
  ]);
});

test("a hub that does not answer shows no servers and says so, never the example ones", async () => {
  as(ADMINISTRATOR, () => { throw Object.assign(new Error("x"), { status: 503 }); });
  const board = await fleet.getFleet();
  assert.deepEqual([board.data, board.demo, board.source], [{ dockers: [], servers: [] }, false, "failed"]);
  assert.match(board.notice ?? "", /did not answer/);
  assert.equal((await fleet.getDockerDetail("hub-01")).data, null);
});

test("an action the hub does not have yet is named as that", async () => {
  as(ADMINISTRATOR, () => { throw Object.assign(new Error("x"), { status: 404 }); });
  const result = await fleetActions.runFleetAction("docker_stop", { docker_id: "d1" });
  assert.deepEqual([result.ok, result.unavailable], [false, true]);
});

test("a docker that never beat is only alarming when the hub says so", async () => {
  const { deriveHealth } = await import("../templates/app/lib/fleet/types.ts");
  const hub = { name: "hub", state: "Running", last_heartbeat_at: null } as any;
  assert.equal(deriveHealth({ ...hub, heartbeat_status: "green" }), "unknown");
  assert.equal(deriveHealth({ ...hub, heartbeat_status: "red" }), "red");
  assert.equal(deriveHealth({ ...hub, heartbeat_status: "green", last_heartbeat_at: "2020-01-01 00:00:00" }), "red");
});

test("a server that just spoke is green in every time zone", async () => {
  const { canRollbackMove, deriveHealth } = await import("../templates/app/lib/fleet/types.ts");
  const now = Date.UTC(2026, 11, 22, 22, 0, 30); // half a minute past midnight in Musina
  const was = process.env.TZ;
  try {
    for (const zone of ["UTC", "Africa/Johannesburg", "America/New_York"]) {
      process.env.TZ = zone;
      const docker = { name: "a", docker_id: "a", docker_type: "engine", server: "s", state: "Running" };
      assert.equal(deriveHealth({ ...docker, last_heartbeat_at: "2026-12-22 22:00:00" }, now), "green", zone);
      assert.equal(deriveHealth({ ...docker, last_heartbeat_at: "2026-12-22 20:00:00" }, now), "red", zone);
      const move = { state: "switched", red_kept_until: "2026-12-22 22:30:00" } as any;
      assert.deepEqual([canRollbackMove(move, now), canRollbackMove(move, now + 1800_000)], [true, false], zone);
    }
  } finally {
    if (was === undefined) delete process.env.TZ;
    else process.env.TZ = was;
  }
});
