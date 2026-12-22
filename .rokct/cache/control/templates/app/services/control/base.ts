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

import { platformCall } from "@/app/services/base/platform-gateway";
import { envBaseUrl } from "@/app/services/base/tenant-hosts";

/**
 * A hub cmd, asked at the platform's own address (ROKCT_BASE_URL) as the
 * person who is signed in. base_sdk's gateway sends a sign-in only to the
 * address it was made at, so a business's sign-in never reaches the hub's
 * cmds; the hub checks the person again on every one.
 *
 * Answers `{ message }`, the shape the hub pages read. A refusal is thrown
 * with its HTTP `status` on it (./errors.ts reads it).
 */
export class ControlBaseService {
  static async call(cmd: string, args: Record<string, unknown> = {}): Promise<any> {
    return {
      message: await platformCall<any>(cmd, args, { baseUrl: envBaseUrl(), throwOnError: true }),
    };
  }
}
