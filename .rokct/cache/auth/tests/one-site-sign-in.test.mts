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
// One sign-in page for the platform and every business (usesticks.com):
// app/(auth)/tenant-link-one-site.ts under the real auth.ts and actions.ts.
// The server's replies are shaped as core's pulsar/web_sign_in.py and
// user_api_v16.py give them. Every host name here is invented.

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

process.env.ROKCT_BASE_URL = 'https://platform.example.invalid';

const { PlatformGatewayError } = (await import('./two-factor-stubs/platform-gateway.mjs')) as any;
const { default: oneSite, isOwnSite } = await import('./tenant-link-one-site.ts');
await import('./auth.ts');
const { isPlatformStaff } = await import('./platform-staff.ts');
const { login, verifyTwoFactorCode } = await import('./actions.ts');

const g = globalThis as any;
const PLATFORM = 'https://platform.example.invalid';
const ACME = 'https://acme.example.invalid';
const people: Record<string, { site: string; pwd: string }> = {
  'ray@example.invalid': { site: PLATFORM, pwd: 'ray-pw' },
  'owner@acme.invalid': { site: ACME, pwd: 'acme-pw' },
};
const loggedIn = (email: string, extra = {}) => ({
  message: 'Logged In', status_code: 200,
  data: { access_token: 'key1:secret1', refresh_token: 'r1', user: { email, firstname: 'A', role: 'admin', ...extra } },
});

let oneSiteServer = true;
beforeEach(() => {
  oneSiteServer = true;
  g.__tenantLink = oneSite;
  g.__calls = [];
  g.__signedIn = undefined;
  g.__requestHeaders = {};
  g.__replies = {
    'api.platform.sign_in_at': ({ usr, pwd }: any) => {
      if (!oneSiteServer) throw new PlatformGatewayError('http_error', 404);
      if (pwd === 'too-many') throw new PlatformGatewayError('http_error', 429);
      if (pwd === 'down') throw new PlatformGatewayError('http_error', 503);
      if (people[usr]?.pwd !== pwd) throw new PlatformGatewayError('http_error', 401);
      return { site: people[usr].site };
    },
    'api.user.login': ({ usr }: any, { baseUrl }: any) => {
      if (baseUrl !== PLATFORM) return loggedIn(usr, { platform_admin: g.__lies === true });
      if (!oneSiteServer) return loggedIn(usr);
      return { message: 'Two-factor code required', status_code: 200,
        data: { two_factor_required: true, tmp_id: 'c1', setup: true } };
    },
    'api.user.verify_login_otp': () => loggedIn('ray@example.invalid', { platform_admin: true }),
    'tenant.api.get_subscription_details': () => ({ plan: 'Team', status: 'Active', is_free_plan: 0 }),
    'api.system.my_sdks': () => ({ sdks: ['crm', 'erp'] }),
  };
  g.__lies = false;
});

const signIn = (email: string, password: string, extra: Record<string, string> = {}) => {
  const data = new FormData();
  for (const [k, v] of Object.entries({ email, password, ...extra })) data.append(k, v);
  return login({ status: 'idle' }, data);
};
const calls = () => g.__calls.map((c: any) => [c.cmd, c.options.baseUrl]);

describe('one sign-in page for everyone', () => {
  it('signs a business in at its own address, with its own SDK list and no platform rights', async () => {
    assert.equal((await signIn('owner@acme.invalid', 'acme-pw')).status, 'success');
    assert.deepEqual(calls(), [
      ['api.platform.sign_in_at', PLATFORM],
      ['api.user.login', ACME],
      ['tenant.api.get_subscription_details', ACME],
      ['api.system.my_sdks', ACME],
    ]);
    assert.equal(g.__signedIn.siteName, ACME);
    assert.deepEqual(g.__signedIn.sdks, ['crm', 'erp']);
    assert.equal(g.__signedIn.platformAdmin, false);
  });

  it('asks a platform administrator for the code, at the platform address', async () => {
    const state = await signIn('ray@example.invalid', 'ray-pw');
    assert.equal(state.status, 'two_factor');
    assert.equal(state.twoFactor!.siteName, PLATFORM);
    g.__calls = [];
    const done = await verifyTwoFactorCode({ email: 'ray@example.invalid', challenge: 'c1', code: '123456',
      siteName: state.twoFactor!.siteName });
    assert.equal(done.status, 'success');
    assert.deepEqual(calls(), [['api.user.verify_login_otp', PLATFORM]]); // no password, so nothing is looked up
    assert.equal(g.__signedIn.platformAdmin, true);
    assert.deepEqual(g.__signedIn.roles, ['System Manager']);
  });

  it('tries no sign-in after the server refused the pair', async () => {
    for (const pwd of ['wrong', 'too-many', 'down']) {
      g.__calls = [];
      assert.equal((await signIn('owner@acme.invalid', pwd)).status, 'failed');
      assert.deepEqual(g.__calls.map((c: any) => c.cmd), ['api.platform.sign_in_at'], pwd);
    }
    assert.equal(g.__signedIn, undefined);
  });

  it('says a password is wrong only when somebody said so', async () => {
    const said = async (pwd: string) => { const s = await signIn('owner@acme.invalid', pwd); return [s.unanswered ?? false, s.error]; };
    assert.deepEqual(await said('wrong'), [false, 'Invalid credentials.']);
    assert.deepEqual(await said('too-many'), [true, 'Too many tries. Wait a few minutes, then try again.']);
    assert.deepEqual(await said('down'), [true, "We can't sign you in right now. Try again in a few minutes."]);
  });

  it('and the same when only the business itself does not answer', async () => {
    const replies: [any, RegExp][] = [
      [() => { throw new PlatformGatewayError('network_error'); }, /right now/],
      [() => { throw new PlatformGatewayError('http_error', 502); }, /right now/],
      [() => { throw new PlatformGatewayError('http_error', 429); }, /Too many tries/],
      [() => ({ message: 'Too many attempts. Try again later.', status_code: 429 }), /Too many tries/],
    ];
    for (const [reply, words] of replies) {
      g.__replies['api.user.login'] = reply;
      const state = await signIn('owner@acme.invalid', 'acme-pw');
      assert.equal(state.unanswered, true);
      assert.match(state.error!, words);
    }
    g.__replies['api.user.verify_login_otp'] = replies[0][0];
    const code = await verifyTwoFactorCode({ email: 'ray@example.invalid', challenge: 'c1', code: '123456', siteName: PLATFORM });
    assert.equal(code.status, 'two_factor'); // the code step stays open
    assert.match(code.error!, /right now/);
  });

  it('signing out ends that sign-in at the server that gave it', async () => {
    g.__calls = [];
    g.__replies['api.user.logout'] = () => ({});
    const out = g.__authConfig.events.signOut;
    await out({ token: { apiKey: 'key1', apiSecret: 'secret1', siteName: ACME } });
    assert.deepEqual(calls(), [['api.user.logout', ACME]]);
    assert.equal(g.__calls[0].options.headers.Authorization, 'token key1:secret1');
    delete g.__replies['api.user.logout'];
    await out({ token: { apiKey: 'key1', apiSecret: 'secret1', siteName: ACME } }); // no answer: signed out here all the same
    g.__calls = [];
    for (const m of [{ token: null }, { token: {} }, { session: null }]) await out(m);
    assert.deepEqual(g.__calls, []);
  });

  it('signs in at the platform address while the server is not the one site yet', async () => {
    oneSiteServer = false;
    assert.equal((await signIn('ray@example.invalid', 'ray-pw')).status, 'success');
    assert.equal(calls()[1][1], PLATFORM);
    assert.equal(g.__signedIn.siteName, PLATFORM);
  });
});

describe('an address sent by hand', () => {
  it('never gets the password when it is not one of ours', async () => {
    for (const site of ['evil.invalid', 'https://evil.invalid', 'example.invalid', 'a.b.example.invalid',
      'http://acme.example.invalid', 'acme.example.invalid:8443', 'platform.example.invalid.evil.invalid']) {
      g.__calls = [];
      assert.equal((await signIn('owner@acme.invalid', 'acme-pw', { site_name: site })).status, 'failed', site);
      assert.deepEqual(g.__calls, [], site);
    }
  });

  it('a business that calls itself the platform is not believed', async () => {
    g.__lies = true;
    assert.equal((await signIn('owner@acme.invalid', 'acme-pw')).status, 'success');
    assert.equal(g.__signedIn.platformAdmin, false);
    assert.notDeepEqual(g.__signedIn.roles, ['System Manager']);
  });

  it('knows its own addresses', () => {
    assert.ok(isOwnSite(PLATFORM) && isOwnSite(ACME) && isOwnSite('acme.example.invalid'));
    assert.ok(!isOwnSite('') && !isOwnSite(null) && !isOwnSite('https://user@evil.invalid'));
  });
});

describe('the platform\'s own pages', () => {
  it('are for the people signed in at the platform, whatever a business calls its own', async () => {
    await signIn('owner@acme.invalid', 'acme-pw');
    const owner = g.__signedIn;
    assert.equal(isPlatformStaff(owner), false);
    assert.equal(isPlatformStaff({ ...owner, roles: ['System Manager', 'Administrator', 'admin'] }), false);
    assert.equal(isPlatformStaff({ ...owner, platformAdmin: true }), false);
    assert.equal(isPlatformStaff({ siteName: 'https://evil.invalid', platformAdmin: true }), false);
    await verifyTwoFactorCode({ email: 'ray@example.invalid', challenge: 'c1', code: '123456', siteName: PLATFORM });
    assert.equal(isPlatformStaff(g.__signedIn), true);
    for (const nobody of [null, undefined, {}, { siteName: PLATFORM }, { siteName: PLATFORM, roles: ['user'] }]) {
      assert.equal(isPlatformStaff(nobody as any), false);
    }
  });
});
