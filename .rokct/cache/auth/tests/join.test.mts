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
//
// The link of somebody an owner adds (agent queue item 514): the real
// app/(auth)/invite.ts and auth.ts, with the platform's replies as core's
// pulsar/business_people.py gives them. Every host name and address is invented.

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

process.env.ROKCT_BASE_URL = 'https://platform.example.invalid';

const { PlatformGatewayError } = await import('@/app/services/base/platform-gateway' as string);
const { joinBusiness, readInvite } = await import('./invite.ts');

const g = globalThis as any;
const LOOK = 'api.user.invite';
const ACCEPT = 'api.user.accept_invite';
const good = { key: 'sunny.secret-of-the-link', name: ' Lerato Moloi ', password: 'a new password' };
const refuses = (status?: number) => () => { throw new PlatformGatewayError('http_error', status); };
let logged: string[] = [];

beforeEach(() => {
  g.__calls = [];
  g.__requestHeaders = {};
  g.__signedIn = undefined;
  g.__replies = {
    [LOOK]: () => ({ business: 'Sunny', email: 'lerato@sunny.invalid' }),
    [ACCEPT]: () => ({ business: 'Sunny', email: 'lerato@sunny.invalid' }),
    'api.user.login': ({ usr }: any) => ({ status_code: 200, data: { access_token: 'key1:secret1', user: { email: usr, role: 'user' } } }),
    'tenant.api.get_subscription_details': () => ({ plan: 'Team', status: 'Active', is_free_plan: 0 }),
    'api.system.my_sdks': () => ({ sdks: '*' }),
  };
  logged = [];
  console.error = console.warn = (...a: unknown[]) => { logged.push(a.map(String).join(' ')); };
});

describe('opening the link', () => {
  it('asks the platform address as a guest, and shows the business and the email', async () => {
    assert.deepEqual(await readInvite(good.key), { ok: true, invite: { business: 'Sunny', email: 'lerato@sunny.invalid' } });
    const [call] = g.__calls;
    assert.deepEqual([call.cmd, call.payload], [LOOK, { key: good.key }]);
    assert.equal(call.options.baseUrl, 'https://platform.example.invalid');
    assert.deepEqual([call.options.requireAuth, call.options.session, call.options.visitor], [false, null, true]);
    assert.equal(g.__calls.length, 1); // looking uses nothing up
  });

  it('says why one opens nothing', async () => {
    assert.deepEqual(await readInvite(''), { ok: false, why: 'dead' });
    assert.equal(g.__calls.length, 0);
    for (const [status, why] of [[410, 'dead'], [429, 'wait'], [502, 'later'], [undefined, 'later']] as const) {
      g.__replies[LOOK] = refuses(status);
      assert.deepEqual(await readInvite(good.key), { ok: false, why });
    }
  });
});

describe('saving', () => {
  it('lets them in once and signs them in with what they chose', async () => {
    assert.deepEqual(await joinBusiness(good), { ok: true, signedIn: true });
    assert.deepEqual([g.__calls[0].cmd, g.__calls[0].payload], [ACCEPT, { ...good, name: 'Lerato Moloi' }]);
    assert.equal(g.__calls.filter((c: any) => c.cmd === ACCEPT).length, 1);
    assert.equal(g.__signedIn.email, 'lerato@sunny.invalid');
  });

  it('asks nothing without a name or with a short password', async () => {
    assert.deepEqual(await joinBusiness({ ...good, name: '  ' }), { ok: false, why: 'name' });
    assert.deepEqual(await joinBusiness({ ...good, password: 'seven77' }), { ok: false, why: 'short' });
    assert.deepEqual(await joinBusiness({ ...good, key: '' }), { ok: false, why: 'dead' });
    assert.equal(g.__calls.length, 0);
  });

  it('says why the server refused, and signs nobody in', async () => {
    for (const [status, why] of [[400, 'name'], [403, 'closed'], [409, 'taken'], [410, 'dead'], [422, 'short'], [429, 'wait'], [500, 'later']] as const) {
      g.__replies[ACCEPT] = refuses(status);
      assert.deepEqual(await joinBusiness(good), { ok: false, why });
    }
    assert.equal(g.__signedIn, undefined);
  });

  it('a sign-in that fails afterwards is no failure: they are in and sign in by themselves', async () => {
    g.__replies['api.user.login'] = refuses(503);
    assert.deepEqual(await joinBusiness(good), { ok: true, signedIn: false });
  });

  it('writes down nothing private', async () => {
    g.__replies[ACCEPT] = () => { throw new TypeError(good.password + good.key); };
    assert.deepEqual(await joinBusiness(good), { ok: false, why: 'later' });
    const all = logged.join('\n');
    assert.ok(all.includes(ACCEPT));
    for (const secret of [good.key, 'Lerato', good.password]) assert.ok(!all.includes(secret), secret);
  });
});
