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
// app/(auth)/auth.config.ts: which pages open for whom, on a site with
// ROKCT_SIGNED_IN_HOME. sdk-access.ts is base_sdk's; the stub keeps its rule.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

process.env.ROKCT_SIGNED_IN_HOME = '/handson';
const { authConfig } = await import('./auth.config.ts');

const go = (path: string, user: any = null, method = 'GET') => {
  const nextUrl = new URL(path, 'https://site.invalid');
  const out: any = authConfig.callbacks.authorized({ auth: user ? { user } : null, request: { nextUrl, method } } as any);
  return out instanceof Response ? new URL(out.headers.get('location')!).pathname : out;
};
const business = { isPaaS: true, homePage: '/', roles: ['admin'], sdks: ['crm'] };
const platform = { isPaaS: true, homePage: '/handson', roles: ['System Manager'], platformAdmin: true, sdks: '*' };

describe('pages by address', () => {
  it('the front page stays the public one, signed in or not', () => {
    for (const user of [null, business, platform]) assert.equal(go('/', user), true);
  });
  it('a signed-in person goes from the sign-in page to their pages', () => {
    assert.equal(go('/login', business), '/handson');
    assert.equal(go('/login?next=/handson/all/crm/leads', business), '/handson/all/crm/leads');
    assert.equal(go('/login', platform), '/handson');
  });
  it('nothing under /handson opens signed out', () => {
    for (const path of ['/handson', '/handson/control/fleet', '/handson/all/crm']) assert.equal(go(path), '/login');
  });
  it('and the sign-in page is told which page was wanted', () => {
    const wanted = '/handson/all/crm/leads?status=Open';
    const nextUrl = new URL(wanted, 'https://site.invalid');
    const out: any = authConfig.callbacks.authorized({ auth: null, request: { nextUrl, method: 'GET' } } as any);
    const to = new URL(out.headers.get('location'));
    assert.equal(to.searchParams.get('next'), wanted);
    assert.equal(go(to.pathname + to.search, { ...business, sdks: '*' }), '/handson/all/crm/leads');
  });
  it('a sign-up page that has just signed the person in still gets its answers (the emailed code)', () => {
    assert.equal(go('/register', business), '/handson');
    for (const path of ['/register', '/login']) assert.equal(go(path, business, 'POST'), true);
  });
  it('a business opens the pages of its plan and no other SDK by typing the address', () => {
    assert.equal(go('/handson/all/crm/leads', business), true);
    assert.equal(go('/handson/all/accounting/accounts', business), '/handson');
    assert.equal(go('/handson/all/accounting/accounts', platform), true);
  });
  it('the plan list reaches the middleware', () => {
    const session: any = authConfig.callbacks.session({ session: { user: {} }, token: { sdks: ['crm'] } } as any);
    assert.deepEqual(session.user.sdks, ['crm']);
  });
});
