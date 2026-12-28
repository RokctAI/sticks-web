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
// Queue item 253: the web sign-in with a two-factor code, end to end over
//
// "Forgot password?" (queue item 446): the real app/(auth)/password-reset.ts
// with the platform's replies as core's pulsar/user_api_v16.py gives them.
// Every host name and address here is invented.

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

process.env.ROKCT_BASE_URL = 'https://platform.example.invalid';

const { PlatformGatewayError } = await import('@/app/services/base/platform-gateway' as string);
const { confirmPasswordReset, requestPasswordReset } = await import('./password-reset.ts');

const g = globalThis as any;
const ASK = 'api.user.forgot_password';
const CONFIRM = 'api.user.forgot_password_confirm';
const good = { email: 'thandi@example.invalid', code: '123456', password: 'a new password' };
let logged: string[] = [];

beforeEach(() => {
  g.__calls = [];
  g.__requestHeaders = {};
  g.__replies = {
    [ASK]: () => ({ message: 'If a user with this email/phone exists, a password reset code has been sent.', status_code: 200 }),
    [CONFIRM]: () => ({ message: 'Password updated successfully', status_code: 200 }),
  };
  logged = [];
  console.error = (...a: unknown[]) => { logged.push(a.map(String).join(' ')); };
});

describe('asking for a code', () => {
  it('asks the platform address as a guest, with the email in small letters', async () => {
    assert.deepEqual(await requestPasswordReset({ email: ' Thandi@Example.invalid ' }), { ok: true });
    const [call] = g.__calls;
    assert.equal(call.cmd, ASK);
    assert.deepEqual(call.payload, { user: 'thandi@example.invalid' });
    assert.equal(call.options.baseUrl, 'https://platform.example.invalid');
    assert.equal(call.options.requireAuth, false);
    assert.equal(call.options.session, null);
    assert.equal(call.options.visitor, true);
  });

  it("asks at the tenant's own site on a tenant's domain", async () => {
    g.__requestHeaders = { 'x-rokct-tenant-site': 'bakery.example.invalid' };
    await requestPasswordReset({ email: good.email });
    assert.equal(g.__calls[0].options.baseUrl, 'https://bakery.example.invalid');
  });

  it('sends nothing for what is not an email', async () => {
    for (const email of ['', 'thandi', 'a b@c', '0821234567', undefined as any]) {
      assert.deepEqual(await requestPasswordReset({ email }), { ok: false, why: 'email' });
    }
    assert.equal(g.__calls.length, 0);
  });

  it('says to wait after too many, however the server puts it', async () => {
    g.__replies[ASK] = () => ({ message: 'Too many requests', status_code: 429 });
    assert.deepEqual(await requestPasswordReset(good), { ok: false, why: 'wait' });
    g.__replies[ASK] = () => { throw new PlatformGatewayError('http_error', 429); };
    assert.deepEqual(await requestPasswordReset(good), { ok: false, why: 'wait' });
  });
});

describe('saving the new password', () => {
  it('sends the code and the password once, and signs nobody in', async () => {
    g.__signedIn = undefined;
    assert.deepEqual(await confirmPasswordReset({ ...good, code: ' 123 456 ' }), { ok: true });
    assert.deepEqual(g.__calls.map((c: any) => [c.cmd, c.payload]),
      [[CONFIRM, { email: good.email, verify_code: '123456', password: good.password }]]);
    assert.equal(g.__signedIn, undefined);
  });

  it('refuses a short password and half a code before asking', async () => {
    assert.deepEqual(await confirmPasswordReset({ ...good, password: 'seven77' }), { ok: false, why: 'short' });
    assert.deepEqual(await confirmPasswordReset({ ...good, code: '12345' }), { ok: false, why: 'code' });
    assert.equal(g.__calls.length, 0);
  });

  it('says the same for a wrong code, a used one and an email nobody has', async () => {
    for (const status_code of [400, 403, 404]) {
      g.__replies[CONFIRM] = () => ({ message: 'x', status_code });
      assert.deepEqual(await confirmPasswordReset(good), { ok: false, why: 'code' });
    }
    g.__replies[CONFIRM] = () => ({ message: 'x', status_code: 429 });
    assert.deepEqual(await confirmPasswordReset(good), { ok: false, why: 'wait' });
  });

  it('says it is our side when the server is away, and writes down nothing private', async () => {
    for (const fault of [() => { throw new PlatformGatewayError('network_error'); },
      () => { throw new PlatformGatewayError('http_error', 502); }, () => null, () => { throw new TypeError(good.password); }]) {
      g.__replies[CONFIRM] = fault;
      assert.deepEqual(await confirmPasswordReset(good), { ok: false, why: 'later' });
    }
    const all = logged.join('\n');
    assert.ok(all.includes(CONFIRM));
    for (const secret of [good.email, good.code, good.password]) assert.ok(!all.includes(secret), secret);
  });
});
