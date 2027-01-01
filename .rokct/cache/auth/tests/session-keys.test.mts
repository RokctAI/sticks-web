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

// Queue item 584: a signed-in person's own keys to the backend stay on the
// website's server. Runs the real auth.ts, auth.config.ts, actions.ts,
// app/lib/session.ts and the [...nextauth] route. next-auth is a stand-in that
// does with the config what next-auth 5.0.0-beta.30 does: it hands the
// session callback's answer on as JSON, from auth(), GET /session and the
// POST /session of a page's update() alike. Every address is invented.

import assert from 'node:assert/strict';
import { register } from 'node:module';
import { beforeEach, test } from 'node:test';

const js = (code: string) => `data:text/javascript,${encodeURIComponent(code)}`;
const nothing = js('export default {}; export const linkRegisteredAccount = 0, loadRegisterProvisioner = 0, resolveRegisterBaseUrl = 0, decodeSource = 0, SIGNUP_SOURCE_COOKIE = 0, TENANT_SITE_HEADER = 0;');
const STAND_INS: Record<string, string> = {
  'server-only': js(''),
  'next/headers': js('export const headers = async () => new Map(); export const cookies = async () => globalThis.jar;'),
  'next-auth': js(`
    export class AuthError extends Error {}
    export class CredentialsSignin extends AuthError {}
    export const NextAuthConfig = null; // a type, imported by name in auth.config.ts
    export default (config) => {
      const read = async () => {
        if (!globalThis.cookie) return null;
        const token = await config.callbacks.jwt({ token: { ...globalThis.cookie } });
        if (token === null) return (globalThis.cookie = null); // next-auth takes the cookie away
        const session = { user: { email: token.email }, expires: "2027-01-01T00:00:00.000Z" };
        return JSON.parse(JSON.stringify(await config.callbacks.session({ session, token })));
      };
      const answer = async () => Response.json(await read());
      globalThis.config = config;
      return { handlers: { GET: answer, POST: answer }, auth: read, signIn: async () => {}, signOut: async () => {} };
    };`),
  'next-auth/providers/credentials': js('export default (o) => o;'),
  '@/app/config/compose': js('export const AI_FIRST = true;'),
  '@/app/services/base/platform-gateway': js(`
    export class PlatformGatewayError extends Error {}
    export async function platformCall(cmd) {
      const reply = globalThis.replies[cmd];
      if (!reply) throw new PlatformGatewayError(cmd);
      return reply;
    }`),
  '@/app/services/base/gateway-constants': js('export const PLATFORM_GATEWAY_PATH = "/api/v1/method/rokct.platform.api";'),
  '@/app/services/base/tenant-hosts': js(`
    export const envBaseUrl = () => process.env.ROKCT_BASE_URL;
    export const sameSite = (a, b) => a === b;`),
  '@/app/services/base/tenant-host-control': nothing,
  '@/components/custom/nav/sdk-access': js('export const routeAllowed = () => true;'),
  './register-link': nothing,
  './register-provision': nothing,
  './register-provision-default': nothing,
  './signup-source': nothing,
  './tenant-link': js('export const loadTenantLink = async () => ({ resolveLink: async () => null });'),
};
const HERE = new URL('./', import.meta.url).href;
register(
  js(`
  const STAND_INS = ${JSON.stringify(STAND_INS)};
  export async function resolve(specifier, context, next) {
    if (STAND_INS[specifier]) return { url: STAND_INS[specifier], shortCircuit: true };
    if (specifier === "@/app/(auth)/auth") return next(${JSON.stringify(HERE)} + "auth.ts", context);
    const local = specifier.startsWith("./") && !/\\.m?[jt]s$/.test(specifier);
    return next(local ? specifier + ".ts" : specifier, context);
  }`),
);

const g = globalThis as any;
process.env.ROKCT_BASE_URL = 'https://shop.one-site.test';
delete process.env.ROKCT_SIGNED_IN_HOME;
await import('./auth.ts');
const { getCurrentSession: forTheBrowser, ...actions } = await import('./actions.ts');
const seam = await import('./session.ts');
const route = await import('./route.ts');
const { authConfig } = await import('./auth.config.ts');

/** The visitor's other cookies, as next/headers hands them over. */
class Jar {
  kept = new Map<string, any>();
  get = (name: string) => this.kept.get(name);
  getAll = () => [...this.kept.values()];
  set = (name: string, value: string, how: object = {}) => void this.kept.set(name, { name, value, ...how });
}

const KEY = 'key-of-ann';
const SECRET = 'secret-of-ann';
const REFRESH = 'refresh-of-ann';
const holdsNoKey = (text: string, from: string) => {
  for (const value of [KEY, SECRET, REFRESH, 'apiKey', 'apiSecret', 'refreshToken']) {
    assert.ok(!text.includes(value), `${from} holds ${value}`);
  }
};

const signIn = async () => {
  const user = await g.config.providers[0].authorize({ email: 'ann@one-site.test', password: 'pw' });
  g.cookie = await g.config.callbacks.jwt({ token: { email: user.email }, user });
};

beforeEach(async () => {
  g.cookie = null;
  g.jar = new Jar();
  g.replies = {
    'api.user.login': {
      status_code: 200,
      data: { access_token: `${KEY}:${SECRET}`, refresh_token: REFRESH, expires_at: 4102444800, user: { firstname: 'Ann', role: 'user' } },
    },
    'tenant.api.get_subscription_details': { plan: 'Pro', status: 'Active', is_free_plan: 0 },
    'api.system.my_sdks': { sdks: ['crm'] },
  };
  await signIn();
});

test('the sign-in keeps the keys in its cookie, and what renews them', () => {
  assert.equal(g.cookie.apiKey, KEY);
  assert.equal(g.cookie.apiSecret, SECRET);
  assert.equal(g.cookie.refreshToken, REFRESH);
  assert.equal(g.cookie.keysEnd, 4102444800000);
});

test('a platform administrator\'s cookie holds nothing that renews it', async () => {
  const { data } = g.replies['api.user.login'];
  data.user.platform_admin = true;
  await signIn();
  assert.equal(g.cookie.platformAdmin, true);
  assert.equal(g.cookie.keysEnd, 4102444800000);
  assert.ok(!JSON.stringify(g.cookie).includes(REFRESH));
});

test('a server that does not say when the keys end: no refresh token is kept', async () => {
  delete g.replies['api.user.login'].data.expires_at;
  await signIn();
  assert.ok(!JSON.stringify(g.cookie).includes(REFRESH));
});

test('no answer of /api/auth/session holds a key, read or updated by a page', async () => {
  for (const method of ['GET', 'POST'] as const) {
    const answer = await (await (route as any)[method](new Request('https://shop.one-site.test/api/auth/session'))).text();
    assert.equal(JSON.parse(answer).user.plan, 'Pro');
    holdsNoKey(answer, method);
  }
});

test('a page that asks for the session through a server action gets no key', async () => {
  const session = await forTheBrowser();
  assert.equal(session?.user?.email, 'ann@one-site.test');
  assert.equal((session?.user as any).apiKey, undefined);
  holdsNoKey(JSON.stringify(session), 'the server action');
  assert.equal((actions as any).refreshTokens, undefined);
});

test('the gateway still finds the keys, to sign the person\'s calls', async () => {
  for (const session of [await seam.auth(), await seam.getCurrentSession()]) {
    const { apiKey, apiSecret } = session.user;
    assert.equal(apiKey, KEY);
    assert.equal(apiSecret, SECRET);
    assert.equal(session.user.siteName, 'shop.one-site.test');
  }
});

test('that same session handed to a page\'s header carries no key', async () => {
  const session = await seam.getCurrentSession();
  holdsNoKey(JSON.stringify(session), 'the page');
  holdsNoKey(JSON.stringify({ ...session, user: { ...session.user } }), 'a copy');
  const seen: string[] = [];
  for (const key in session.user) seen.push(key);
  holdsNoKey(seen.join(), 'the list of fields');
  assert.ok(seen.includes('plan'));
});

test('a sign-in from before keeps working and loses its old refresh token', async () => {
  g.cookie = { ...g.cookie, refreshToken: REFRESH, keysEnd: undefined };
  assert.equal((await seam.getCurrentSession()).user.apiSecret, SECRET);
  assert.equal((await g.config.callbacks.jwt({ token: { ...g.cookie } })).refreshToken, undefined);
});

test('nobody signed in: no session and no error', async () => {
  g.cookie = null;
  assert.equal(await seam.auth(), null);
  assert.equal(await seam.getCurrentSession(), null);
  assert.equal(await forTheBrowser(), null);
});

test('the /admin pages open for an administrator and nobody else', async () => {
  const callbacks = authConfig.callbacks as any;
  const go = async (path: string, role: string | null) => {
    const auth = role
      ? await callbacks.session({ session: { user: { email: 'ann@one-site.test' } }, token: { roles: [role] } })
      : null;
    const out = callbacks.authorized({ auth, request: { nextUrl: new URL(path, 'https://shop.one-site.test') } });
    return out instanceof Response ? new URL(out.headers.get('location')!).pathname : out;
  };
  for (const path of ['/admin', '/admin/settings/general']) {
    assert.equal(await go(path, null), '/login');
    for (const role of ['user', 'seller', 'deliveryman', 'partner']) assert.equal(await go(path, role), '/');
    for (const role of ['System Manager', 'Administrator']) assert.equal(await go(path, role), true);
  }
  assert.equal(await go('/administration', 'user'), true);
});

// Queue item 1245. Every answer to a signed-in request writes the sign-in
// cookie again, so one that comes after "Sign out" puts it back.
const signOut = async () => {
  const late = g.cookie;
  await g.config.events.signOut({ token: late });
  g.cookie = null;
  return late;
};

test('a late answer that brings the cookie back signs nobody in again', async () => {
  const late = await signOut();
  g.cookie = late;
  assert.equal(await seam.auth(), null);
  assert.equal(g.cookie, null, 'the cookie is taken away');
  g.cookie = late;
  assert.equal(await forTheBrowser(), null);
  assert.equal(await (authConfig.callbacks as any).jwt({ token: { ...late } }), null, 'the middleware renews it no more');
});

test('whoever signs in again is in, also with the same keys', async () => {
  const before = await signOut();
  await signIn();
  assert.equal(g.cookie.apiKey, before.apiKey);
  assert.equal((await seam.auth())?.user?.email, 'ann@one-site.test');
  assert.ok(await (authConfig.callbacks as any).jwt({ token: { ...g.cookie } }));
});

test('what signing out leaves behind opens nothing, and no page script reads it', async () => {
  for (const [name, secure] of [['authjs.session-token', false], ['__Secure-authjs.session-token', true]] as const) {
    g.jar = new Jar();
    g.jar.set(name, 'sealed');
    await signIn();
    await signOut();
    const left = g.jar.get('rokct-signed-out');
    assert.equal(left.httpOnly, true);
    assert.equal(left.secure, secure);
    holdsNoKey(JSON.stringify(left), 'the cookie left behind');
  }
});

test('a sign-in from before this has no number: it stays in, and signs out as it did', async () => {
  delete g.cookie.signInId;
  assert.equal((await seam.auth())?.user?.email, 'ann@one-site.test');
  await signOut();
  assert.equal(g.jar.get('rokct-signed-out'), undefined);
});
