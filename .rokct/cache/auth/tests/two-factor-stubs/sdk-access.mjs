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

// base_sdk's components/custom/nav/sdk-access.ts, two routes of it.
const OWNER = { "/handson/all/crm": "crm", "/handson/all/accounting": "erp" };
export function routeAllowed(sdks, url) {
  const owner = Object.keys(OWNER).find((r) => url === r || url.startsWith(r + "/"));
  return !owner || !Array.isArray(sdks) || sdks.includes(OWNER[owner]);
}
