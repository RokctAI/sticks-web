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

// The business's own logo as a picture, for its page and the menu (Ray
// 2027-01-01: "Let's businesses add logo or wordmark in sticks"). Only for who
// is signed in to that business; without a logo there is no picture, and the
// page shows its icon. Kept by the browser, and asked about again each time.

import { readOwnLogo } from "../../books/books";

const NONE = () => new Response(null, { status: 204, headers: { "cache-control": "private, no-store" } });

export async function GET(request: Request) {
  const have = /^(?:W\/)?"([\w.-]+)"$/.exec(request.headers.get("if-none-match") ?? "")?.[1];
  const logo = await readOwnLogo(have);
  if (!logo?.version) return NONE();
  const headers = { etag: `"${logo.version}"`, "cache-control": "private, no-cache" };
  if (!logo.data) return new Response(null, { status: 304, headers });
  return new Response(Buffer.from(logo.data, "base64"), {
    headers: { ...headers, "content-type": logo.kind === "jpeg" ? "image/jpeg" : "image/png", "x-content-type-options": "nosniff" },
  });
}
