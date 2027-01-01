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

// Queue item 273: a sign-in at the platform address gives the hub's web panel
// a session of the platform's own, over the real app/(auth)/auth.ts and
// app/(auth)/auth.config.ts. Their packages and host modules are stand-ins
// made below; the replies are shaped as core's pulsar/user_api_v16.py gives
// them. Every address here is invented.

import assert from 'node:assert/strict';
import { register } from 'node:module';
import { beforeEach, test } from 'node:test';

const js = (code: string) => `data:text/javascript,${encodeURIComponent(code)}`;
const STAND_INS: Record<string, string> = {
  'next/headers': js('export const cookies = async () => new Map();'),
  'next-auth': js(`
    export class AuthError extends Error {}
    export class CredentialsSignin extends AuthError {}
    export const NextAuthConfig = null; // a type, imported by name in auth.config.ts
    export default (config) => {
      globalThis.config = config;
      return { handlers: {}, auth: async () => null, signIn: async () => {}, signOut: async () => {} };
    };`),
  'next-auth/providers/credentials': js('export default (o) => o;'),
  '@/app/config/compose': js('export const AI_FIRST = true;'),
  '@/app/services/base/platform-gateway': js(`
    export class PlatformGatewayError extends Error {}
    export async function platformCall(cmd, payload, options) {
      globalThis.calls.push(cmd);
      const reply = globalThis.replies[cmd];
      if (!reply) throw new PlatformGatewayError(cmd + ": not found at the platform address");
      return reply;
    }`),
  '@/app/services/base/gateway-constants': js('export const PLATFORM_GATEWAY_PATH = "/api/v1/method/rokct.platform.api";'),
  '@/app/services/base/tenant-hosts': js(`
    export const envBaseUrl = () => process.env.ROKCT_BASE_URL;
    export const sameSite = (a, b) => a === b;`),
  '@/components/custom/nav/sdk-access': js('export const routeAllowed = () => true;'),
  './tenant-link': js('export const loadTenantLink = async () => ({ resolveLink: async () => null });'),
};
register(
  js(`
  const STAND_INS = ${JSON.stringify(STAND_INS)};
  export async function resolve(specifier, context, next) {
    if (STAND_INS[specifier]) return { url: STAND_INS[specifier], shortCircuit: true };
    const local = specifier.startsWith("./") && !/\\.m?[jt]s$/.test(specifier);
    return next(local ? specifier + ".ts" : specifier, context);
  }`),
);

const g = globalThis as any;
process.env.ROKCT_BASE_URL = 'https://platform.one-site.test';
await import('./auth.ts');
const { authConfig } = await import('./auth.config.ts');

const reply = (user: Record<string, unknown>) => ({
  status_code: 200,
  message: 'Logged In',
  data: { access_token: 'key:secret', refresh_token: 'refresh', user: { firstname: null, home_page: null, ...user } },
});

async function signIn() {
  const user = await g.config.providers[0].authorize({ email: 'ann@one-site.test', password: 'pw' });
  const token = await g.config.callbacks.jwt({ token: {}, user });
  const session = await g.config.callbacks.session({ session: { user: {} }, token });
  return { user, token, session: session.user };
}

beforeEach(() => {
  g.calls = [];
  g.replies = {};
});

test('a platform administrator gets the platform\'s own session, and no plan is asked for', async () => {
  g.replies['api.user.login'] = reply({ role: 'user', platform_admin: true });
  const { session, token } = await signIn();
  assert.deepEqual(g.calls, ['api.user.login']);
  assert.equal(session.platformAdmin, true);
  assert.deepEqual(session.roles, ['System Manager']);
  assert.equal(session.plan, 'Ultra');
  assert.equal(session.status, 'Active');
  assert.equal(session.is_free_plan, 0);
  assert.equal(session.sdks, '*');
  assert.equal(session.homePage, '/handson');
  assert.equal(session.siteName, 'platform.one-site.test');
  // Nor later: the ten-minute SDK list and the pending plan are a business's.
  await g.config.callbacks.jwt({ token: { ...token, sdksCheckedAt: 0, subscriptionCheckedAt: 0 } });
  assert.deepEqual(g.calls, ['api.user.login']);
});

// What the middleware does: it has auth.config.ts alone, so the session it sees is what that file's own session
// callback makes of the token.
async function frontPage(token: Record<string, unknown>) {
  const callbacks = authConfig.callbacks as any;
  const session = await callbacks.session({ session: { user: { email: 'ann@one-site.test' } }, token });
  const nextUrl = new URL('https://panel.one-site.test/');
  const answer = callbacks.authorized({ auth: session, request: { nextUrl } });
  return { user: session.user, goesTo: answer === true ? null : answer.headers.get('location') };
}

test('the front page sends them to the control pages', async () => {
  g.replies['api.user.login'] = reply({ role: 'user', platform_admin: true });
  assert.equal((await frontPage((await signIn()).token)).goesTo, 'https://panel.one-site.test/handson');
});

test('the front page is as before for anyone else', async () => {
  for (const role of ['user', 'System Manager', 'seller']) {
    g.replies['api.user.login'] = reply({ role, home_page: '/elsewhere' });
    const { user, goesTo } = await frontPage((await signIn()).token);
    // The role is there for the /admin pages (queue item 584).
    assert.deepEqual(user, { email: 'ann@one-site.test', roles: [role] });
    assert.equal(goesTo, null);
  }
});

test('a business\'s own sign-in is as before: its role, its plan, its SDK list', async () => {
  g.replies['api.user.login'] = reply({ role: 'user' });
  g.replies['tenant.api.get_subscription_details'] = { plan: 'Team (Monthly)', status: 'Active', is_free_plan: 0 };
  g.replies['api.system.my_sdks'] = { sdks: ['crm'] };
  const { session, token } = await signIn();
  assert.deepEqual(g.calls, ['api.user.login', 'tenant.api.get_subscription_details', 'api.system.my_sdks']);
  assert.equal(session.platformAdmin, false);
  assert.deepEqual(session.roles, ['user']);
  assert.equal(session.plan, 'Team');
  assert.deepEqual(session.sdks, ['crm']);
  assert.equal(session.worksHere, undefined); // an older server doesn't say who works there
  assert.equal(session.homePage, '/');
  // Ten minutes on the list is read again: once, however often the session is.
  g.replies['api.system.my_sdks'] = { sdks: ['crm', 'erp'] };
  const old = () => g.config.callbacks.jwt({ token: { ...token, sdksCheckedAt: 0 } });
  for (const read of [...(await Promise.all([old(), old()])), await old()]) assert.deepEqual(read.sdks, ['crm', 'erp']);
  assert.equal(g.calls.length, 4);
  // Somebody else's sign-in asks for its own.
  await g.config.callbacks.jwt({ token: { ...token, apiSecret: 'another', sdksCheckedAt: 0 } });
  assert.equal(g.calls.length, 5);
});

test('today\'s hub: a System Manager\'s sign-in is as before', async () => {
  g.replies['api.user.login'] = reply({ role: 'System Manager' });
  const { session } = await signIn();
  assert.equal(session.platformAdmin, false);
  assert.deepEqual(session.roles, ['System Manager']);
  assert.equal(session.plan, 'Ultra');
  assert.equal(session.sdks, undefined);
  assert.equal(session.homePage, '/');
});

test('only a plain true counts as the platform\'s mark', async () => {
  for (const mark of ['true', 1, {}, null]) {
    g.replies['api.user.login'] = reply({ role: 'user', platform_admin: mark });
    const { session } = await signIn();
    assert.equal(session.platformAdmin, false);
    assert.deepEqual(session.roles, ['user']);
  }
});

test('a shop of a delivery business is known as somebody who does not work there', async () => {
  g.replies['api.user.login'] = reply({ role: 'user' });
  g.replies['tenant.api.get_subscription_details'] = { status: 'Active', modules: [] };
  g.replies['api.system.my_sdks'] = { sdks: ['crm'], works_here: false };
  const { session, token } = await signIn();
  assert.equal(session.worksHere, false);
  // The owner took them on since: the next reading of the list says so.
  g.replies['api.system.my_sdks'] = { sdks: ['crm'], works_here: true };
  assert.equal((await g.config.callbacks.jwt({ token: { ...token, apiSecret: 'taken-on', sdksCheckedAt: 0 } })).worksHere, true);
});
