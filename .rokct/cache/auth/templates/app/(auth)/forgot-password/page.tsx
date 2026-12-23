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
// "Forgot password?" (queue item 446). The steps are in
// ./use-password-reset.ts, the calls in ../password-reset.ts, the look in
// ./forgot-password-view.tsx, which a site's home SDK may install its own of.

import { RETURN_TO_PARAM, safeReturnPath } from "../return-to";

import { ForgotPasswordView } from "./forgot-password-view";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return <ForgotPasswordView next={safeReturnPath(params[RETURN_TO_PARAM])} />;
}
