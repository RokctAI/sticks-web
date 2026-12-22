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
"use server";

// The return page after PayFast (register/paid): asks the hub how the held
// sign-up is going (control:payfast_signup_status, guest, by the claim the
// provisioner kept). Once PayFast has confirmed and the hub has made the
// site, the hub hands over the onboarding session once: it is kept like a
// free sign-up's, and the page moves on to the email PIN step.

import { hubCall } from "@/app/(auth)/agent-hub-call";
import {
  forgetPaymentClaim,
  readPaymentClaim,
  rememberOnboardingToken,
} from "@/app/(auth)/agent-onboarding-session";

export type PaidSignupState =
  | { status: "none" }
  /** `paid`: PayFast has told the hub so. False: nothing yet, or they stopped. Null: the hub could not be asked. */
  | { status: "waiting"; paid: boolean | null }
  | { status: "ready"; email: string }
  | { status: "cancelled" }
  | { status: "failed"; error: string };

export async function paidSignupState(): Promise<PaidSignupState> {
  const claim = await readPaymentClaim();
  if (!claim || !process.env.ROKCT_BASE_URL) return { status: "none" };
  const out = await hubCall("control:payfast_signup_status", { claim });
  if (!out.ok) return { status: "waiting", paid: null };
  const data = out.data as { state?: unknown; onboarding_token?: unknown; email?: unknown; message?: unknown } | null;
  const state = data?.state;
  if (typeof data?.onboarding_token === "string" && data.onboarding_token) {
    await rememberOnboardingToken(data.onboarding_token);
    await forgetPaymentClaim();
    return { status: "ready", email: typeof data?.email === "string" ? data.email : "" };
  }
  // Provisioning with no token: the session went to an earlier poll, or the
  // hub opened none. Keep the claim and keep asking rather than show a PIN
  // step with no session behind it.
  if (state === "Cancelled") return { status: "cancelled" };
  if (state === "Setup Failed") {
    return { status: "failed", error: typeof data?.message === "string" ? data.message : "" };
  }
  if (state === "unknown") return { status: "none" };
  return { status: "waiting", paid: state !== "Awaiting Payment" };
}
