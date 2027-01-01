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
// Queue item 1265: a sign-in on a website lasts from its last use. Runs the
// real keep-signed-in.ts against a made-up server that keeps the real one's
// rules (core pulsar/auth_sessions.py): keys last 24 hours, a refresh token
// works once, and new keys stop the old ones at once.

import assert from 'node:assert/strict';
import { register } from 'node:module';
import { beforeEach, test } from 'node:test';

const js = (code: string) => `data:text/javascript,${encodeURIComponent(code)}`;
register(
  js(`export async function resolve(specifier, context, next) {
    if (specifier === "@/app/services/base/gateway-constants")
      return { url: ${JSON.stringify(js('export const PLATFORM_GATEWAY_PATH = "/gateway";'))}, shortCircuit: true };
    return next(specifier, context);
  }`),
);
const { keepSignedIn, keysEndOf, cookiesAfter } = await import('./keep-signed-in.ts');

const HOUR = 3600_000;
const SITE = 'https://acme.one-site.test';
const g = globalThis as any;
let clock = 0, n = 0, run = 0;
Date.now = () => clock;

/** The server: its live keys and refresh token, and what it was asked. */
const server = { keys: '', end: 0, refresh: '' as string | null, asked: [] as string[], urls: new Set<string>(), broken: null as null | (() => Response) };
const json = (body: object, status = 200) => Response.json(body, { status });
function give() {
  n++;
  Object.assign(server, { keys: `k${n}:s${n}`, end: clock + 24 * HOUR, refresh: `r${n}` });
  return { access_token: server.keys, refresh_token: server.refresh, expires_at: server.end / 1000 };
}
g.fetch = async (url: URL, init: any) => {
  const { cmd, payload } = JSON.parse(init.body);
  server.asked.push(cmd);
  server.urls.add(String(url));
  await new Promise((done) => setImmediate(done));
  if (server.broken) return server.broken();
  if (cmd === 'api.auth.refresh') {
    if (payload.refresh_token !== server.refresh) return json({ message: { status: false, message: 'Invalid refresh token' } });
    return json({ message: { status: true, data: give() } });
  }
  const live = init.headers.Authorization === `token ${server.keys}` && server.end > clock;
  return live ? json({ message: { sdks: '*' } }) : json({ error: 'login required' }, 401);
};

const signIn = (more: object = {}) => {
  const got = give();
  const [apiKey, apiSecret] = got.access_token.split(':');
  return { apiKey, apiSecret, refreshToken: got.refresh_token, keysEnd: keysEndOf(got.expires_at), siteName: SITE, email: 'ann@one-site.test', ...more };
};
const works = (t: any) => `${t?.apiKey}:${t?.apiSecret}` === server.keys && server.end > clock;

beforeEach(() => {
  clock = Date.UTC(2027, 0, 2) + ++run * 1000 * HOUR; // each test on days of its own
  Object.assign(server, { asked: [], urls: new Set(), broken: null });
});

test('somebody who comes back every day for two months stays signed in', async () => {
  let cookie: any = signIn();
  for (let day = 0; day < 60; day++) {
    clock += 24 * HOUR + 60_000;
    cookie = await keepSignedIn(cookie);
    assert.ok(works(cookie), `day ${day}`);
  }
  assert.equal(cookie.email, 'ann@one-site.test');
  assert.deepEqual([...server.urls], [`${SITE}/gateway`], 'only their own business is asked');
});

test('nothing is asked while the keys have half their day left', async () => {
  const cookie = signIn();
  clock += 11 * HOUR;
  assert.equal(await keepSignedIn(cookie), cookie);
  assert.deepEqual(server.asked, []);
});

test('pages opened together share one renewal, and a late one with the old cookie gets the same keys', async () => {
  const old = signIn();
  clock += 13 * HOUR;
  const all = await Promise.all([1, 2, 3, 4].map(() => keepSignedIn({ ...old })));
  assert.ok(all.every(works));
  clock += HOUR;
  assert.ok(works(await keepSignedIn({ ...old })));
  assert.equal(server.asked.length, 1);
  // Also once those keys were renewed in their turn.
  clock += 13 * HOUR;
  const next = await keepSignedIn(all[0]!);
  assert.ok(works(next));
  assert.ok(works(await keepSignedIn({ ...old })));
  assert.equal(server.asked.length, 2);
});

test('a server that restarts signs nobody out, and is asked again later', async () => {
  const away: [string, () => Response][] = [
    ['no connection', () => { throw new TypeError('fetch failed'); }],
    ['502', () => new Response('<html>Bad gateway</html>', { status: 502 })],
    ['a web page', () => new Response('<html>We are updating</html>')],
    ['a web page that says no', () => new Response('<html>Access denied</html>', { status: 403 })],
    ['503', () => json({ error: 'not ready yet' }, 503)],
    ['no keys in the answer', () => json({ message: { status: true, data: {} } })],
  ];
  for (const [what, broken] of away) {
    const cookie = signIn();
    clock += 25 * HOUR;
    server.broken = broken;
    assert.deepEqual(await keepSignedIn(cookie), cookie, what);
    await keepSignedIn(cookie);
    server.broken = null;
    clock += 16_000;
    assert.ok(works(await keepSignedIn(cookie)), what);
  }
  assert.equal(server.asked.length, away.length * 2, 'not asked again on every page');
});

test('the server\'s own no ends it: signed out, a new password, a person taken off', async () => {
  for (const no of [null, () => json({ error: 'login required' }, 401), () => json({ error: 'not allowed' }, 403)]) {
    const cookie = signIn();
    clock += 13 * HOUR;
    server.refresh = null;
    server.broken = no;
    assert.equal(await keepSignedIn(cookie), null);
    server.broken = null;
  }
});

test('a platform administrator has no refresh token here: over after 24 hours, without a call', async () => {
  const cookie = signIn({ refreshToken: undefined });
  clock += 23 * HOUR;
  assert.equal(await keepSignedIn(cookie), cookie);
  clock += HOUR;
  assert.equal(await keepSignedIn(cookie), null);
  assert.deepEqual(server.asked, []);
});

test('a sign-in from before this stays while its keys work, and then goes to sign in', async () => {
  const cookie = signIn({ refreshToken: undefined, keysEnd: undefined });
  assert.equal(await keepSignedIn(cookie), cookie);
  assert.equal(await keepSignedIn(cookie), cookie);
  assert.deepEqual(server.asked, ['api.system.my_sdks']);
  clock += 11 * 60_000;
  server.broken = () => new Response('', { status: 502 });
  assert.equal(await keepSignedIn(cookie), cookie);
  server.broken = null;
  clock += 24 * HOUR;
  assert.equal(await keepSignedIn(cookie), null);
});

test('nobody signed in, or no keys: nothing happens', async () => {
  for (const token of [{}, { apiKey: 'k' }, { apiKey: 'k', apiSecret: 's' }]) assert.equal(await keepSignedIn(token), token);
  assert.equal(keysEndOf(undefined), undefined);
  assert.equal(keysEndOf('2027-01-02 10:00:00'), undefined);
  assert.deepEqual(server.asked, []);
});

test('the page being opened gets the new sign-in, in pieces too, and keeps the other cookies', () => {
  const had = 'theme=dark; __Secure-authjs.session-token=old; a=b=c';
  assert.equal(cookiesAfter(had, ['__Secure-authjs.session-token=new; Path=/; HttpOnly', 'other=1']), 'theme=dark; __Secure-authjs.session-token=new; a=b=c');
  assert.equal(cookiesAfter('authjs.session-token=old', ['authjs.session-token=; Max-Age=0', 'authjs.session-token.0=x; Path=/', 'authjs.session-token.1=y; Path=/']),
    'authjs.session-token.0=x; authjs.session-token.1=y');
  assert.equal(cookiesAfter('authjs.session-token=old', ['authjs.session-token=; Max-Age=0']), '');
  assert.equal(cookiesAfter(had, ['authjs.csrf-token=z']), null);
  assert.equal(cookiesAfter(null, []), null);
});
