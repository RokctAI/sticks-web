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
"use client";

// The page PayFast sends a paid-plan sign-up back to (register/paid). The
// hub makes the site and opens the onboarding session only once PayFast
// confirms the payment (Ray 2026-11-27: pay before onboarding), which can
// take a few seconds after the visitor lands here: the page asks every
// three seconds. It says "Payment received" only once PayFast has told the
// hub so, and after a minute without that it says what to do (queue item
// 396). Then it shows the email PIN step (./agent-verify-pin-step.tsx),
// then goes on to the home page, as a free sign-up does.

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { paidSignupState, type PaidSignupState } from "@/app/(auth)/agent-paid-signup";
import { forgetHeldForm } from "@/components/custom/auth/agent-held-form";
import { NOT_SET_UP, fillIn, signUpRefusal } from "@/components/custom/auth/agent-sign-up-refusal";
import AgentVerifyPinStep from "@/components/custom/auth/agent-verify-pin-step";
import { HubTheme } from "@/components/custom/hub/hub-theme";
import { tx } from "@/app/lib/i18n/phrases";

const EVERY_MS = 3000;
/** Without word from PayFast for this long, the person may have stopped there. */
const LONG_MS = 60000;

export default function AgentPaidSignup() {
  const router = useRouter();
  const [state, setState] = useState<PaidSignupState>({ status: "waiting", paid: null });
  const [long, setLong] = useState(false);

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const slow = setTimeout(() => setLong(true), LONG_MS);
    const ask = async () => {
      const next = await paidSignupState().catch((): PaidSignupState => ({ status: "waiting", paid: null }));
      if (!live) return;
      setState(next);
      if (next.status === "ready" || next.status === "failed") forgetHeldForm();
      if (next.status === "waiting") timer = setTimeout(ask, EVERY_MS);
    };
    ask();
    return () => {
      live = false;
      clearTimeout(slow);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const home = useCallback(() => router.replace("/"), [router]);

  if (state.status === "ready") {
    return <AgentVerifyPinStep next={home} skip={home} email={state.email} siteName={null} />;
  }
  // The hub's reason, when it says more than that; "try again" is not for someone who has paid.
  const why = state.status === "failed" && state.error ? signUpRefusal(state.error) : null;
  return (
    <HubTheme className="hub-card p-6 space-y-4 text-left">
      {state.status === "waiting" && !state.paid && (
        <>
          <h2 className="text-3xl">{tx("Waiting for PayFast")}</h2>
          {long ? (
            <>
              <p className="hub-muted" role="alert">
                {tx("We haven't heard from PayFast yet, so no account was made yet. If you paid, keep this page open. If you stopped before paying, go back and sign up again.")}
              </p>
              <a className="hub-btn w-full block text-center" href="/register">{tx("Back to sign up")}</a>
            </>
          ) : (
            <p className="hub-muted">{tx("PayFast is telling us about your payment. This takes a few seconds.")}</p>
          )}
        </>
      )}
      {state.status === "waiting" && state.paid && (
        <>
          <h2 className="text-3xl">{tx("Payment received")}</h2>
          <p className="hub-muted">{tx("Setting up your business. This takes a few seconds.")}</p>
        </>
      )}
      {state.status === "cancelled" && (
        <>
          <h2 className="text-3xl">{tx("Payment cancelled")}</h2>
          <p className="hub-muted">{tx("Nothing was charged. You can sign up again any time.")}</p>
          <a className="hub-btn w-full block text-center" href="/register">{tx("Sign up again")}</a>
        </>
      )}
      {state.status === "none" && (
        <>
          <h2 className="text-3xl">{tx("Nothing to finish here")}</h2>
          <p className="hub-muted">{tx("This sign-up has finished, or was started in another browser.")}</p>
          <a className="hub-btn w-full block text-center" href="/login">{tx("Log in")}</a>
        </>
      )}
      {state.status === "failed" && (
        <>
          <h2 className="text-3xl">{tx("Your account wasn't made")}</h2>
          <p role="alert">
            {tx("Your card went through at PayFast, but we couldn't set up your account.")} {why && why.why !== NOT_SET_UP && fillIn(tx(why.why), why.values)}
          </p>
          <p className="hub-muted">
            {tx("Please don't sign up again, or you could pay twice. Keep the email that PayFast sent you: it shows what you paid.")}
          </p>
        </>
      )}
    </HubTheme>
  );
}
