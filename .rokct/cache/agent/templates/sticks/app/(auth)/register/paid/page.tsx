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
// usesticks.com/register/paid: where PayFast sends a paid-plan sign-up back to
// (the hub's payfast_return_url), in the site's own frame. Client half:
// sticks-paid-signup.tsx.

import SticksPaidSignup from "@/components/custom/auth/sticks-paid-signup";
import { SiteShell } from "@/components/custom/site-shell";

export const dynamic = "force-dynamic";

export default function RegisterPaidPage() {
  return (
    <SiteShell>
      <SticksPaidSignup />
    </SiteShell>
  );
}
