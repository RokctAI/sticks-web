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

// base_sdk's app/services/base/tenant-hosts.ts, the three helpers the sign-in uses.
export function normalizeSiteUrl(site) {
  const name = (site ?? "").trim();
  if (!name) return undefined;
  return (/^https?:\/\//i.test(name) ? name : `https://${name}`).replace(/\/+$/, "");
}
export const envBaseUrl = () => normalizeSiteUrl(process.env.ROKCT_BASE_URL);
export const sameSite = (a, b) =>
  Boolean(a && b && normalizeSiteUrl(a).toLowerCase() === normalizeSiteUrl(b).toLowerCase());
