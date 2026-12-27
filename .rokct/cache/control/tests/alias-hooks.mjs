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

// Test-only resolve hook: maps the files other SDKs install to stubs,
// and other "@/..." imports to this SDK's templates, so a template runs under node --test.
import { pathToFileURL } from "node:url";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const templates = path.resolve(here, "../templates");

/** The files other SDKs install. */
const STUBS = {
  "@/app/(auth)/auth": "auth.ts",
  "@/app/(auth)/platform-staff": "platform-staff.ts",
  "@/app/lib/stored-time": "stored-time.ts",
  "@/app/services/base/platform-gateway": "platform-gateway.ts",
  "@/app/services/base/tenant-hosts": "tenant-hosts.ts",
  "next/navigation": "navigation.ts",
  "next/cache": "cache.ts",
};

export async function resolve(specifier, context, next) {
  const stub = STUBS[specifier];
  if (stub) return { url: pathToFileURL(path.join(here, "stubs", stub)).href, shortCircuit: true };
  if (specifier.startsWith("@/")) {
    return next(pathToFileURL(path.join(templates, specifier.slice(2) + ".ts")).href, context);
  }
  // A template's own "./base" is "./base.ts" under node.
  if (/^\.\.?\/.*\/?[a-z-]+$/.test(specifier) && !path.extname(specifier)) return next(specifier + ".ts", context);
  return next(specifier, context);
}
