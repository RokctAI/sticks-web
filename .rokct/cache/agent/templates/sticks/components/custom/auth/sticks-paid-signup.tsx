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

// The page PayFast sends a paid-plan sign-up back to (register/paid), in the
// words of what the hub really does (queue items 391 and 396). The hub makes
// the account only once PayFast has confirmed the payment (Ray 2026-11-27: pay
// before onboarding), mostly within seconds, so the page keeps asking. When it
// takes longer the hub keeps trying by itself, looks up a payment PayFast sent
// no notice of, and emails the person when the account is ready: the page says
// so, and that they need not sign up or pay again. "Setup Failed" is not the
// end: the team has been told and the hub is still trying. On a plan with free
// days nothing is charged that day, PayFast only saves the card, so the page
// never says "payment" there. As soon as the
// account is made the page goes on to the email code
// (./agent-verify-pin-step.tsx) and then to AccountReady, as a free sign-up does.

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { getCurrentSession } from "@/app/(auth)/actions";
import { withReturnPath } from "@/app/(auth)/return-to";
import { paidSignupState, type PaidSignupState } from "@/app/(auth)/agent-paid-signup";
import { forgetHeldForm } from "@/components/custom/auth/agent-held-form";
import { fillIn } from "@/components/custom/auth/agent-sign-up-refusal";
import AgentVerifyPinStep from "@/components/custom/auth/agent-verify-pin-step";
import { tx } from "@/app/lib/i18n/phrases";

/** An address to write to about a payment. Empty shows no line: which address is Ray's choice (queue item 408). */
export const SIGN_UP_HELP_EMAIL: string = "";

const EVERY_MS = 3000;
/** Past this the hub's quick try has not worked, or PayFast has not told it yet. */
const LONG_MS = 60000;
const LATER_MS = 15000;
const FAILED_MS = 60000;

function Help() {
  if (!SIGN_UP_HELP_EMAIL) return null;
  return (
    <p className="sx-auth-alt">
      {tx("Questions about your payment? Write to")} <a href={`mailto:${SIGN_UP_HELP_EMAIL}`}>{SIGN_UP_HELP_EMAIL}</a>
    </p>
  );
}

/**
 * After the emailed code, however the sign-up went: somebody the sign-up already signed in goes on to their
 * pages, anyone else is told the account is ready and where to log in.
 */
export function AccountReady({ next = null }: { next?: string | null }) {
  const router = useRouter();
  const [signedOut, setSignedOut] = useState(false);
  useEffect(() => {
    getCurrentSession()
      .catch(() => null)
      .then((session) => (session?.user ? router.replace(withReturnPath("/login", next)) : setSignedOut(true)));
  }, [next, router]);
  return (
    <div className="sx-card-page" role="status">
      <p className="sx-auth-kicker">{tx("Sign up")}</p>
      <h1 className="sx-auth-h">{tx("Your account is ready")}</h1>
      {signedOut ? (
        <>
          <p className="sx-auth-sub">{tx("Log in with the email and password you chose.")}</p>
          <a className="sx-submit" href={withReturnPath("/login", next)}>{tx("Log in")}</a>
        </>
      ) : (
        <div className="sx-shimmers" aria-hidden="true">
          <span className="sx-shimmer" />
          <span className="sx-shimmer" />
        </div>
      )}
    </div>
  );
}

export default function SticksPaidSignup() {
  const [verified, setVerified] = useState(false);
  const [state, setState] = useState<PaidSignupState>({ status: "waiting", paid: null, email: "", free: false });
  const [long, setLong] = useState(false);
  const phase = state.status === "waiting" ? (state.paid ? "paid" : "unpaid") : state.status;
  const since = useRef(0);

  // Each stage has its own minute: a payment confirmed late has only just been confirmed.
  useEffect(() => {
    since.current = Date.now();
    setLong(false);
    const slow = setTimeout(() => setLong(true), LONG_MS);
    return () => clearTimeout(slow);
  }, [phase]);

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async () => {
      const next = await paidSignupState().catch((): PaidSignupState => ({ status: "waiting", paid: null, email: "", free: false }));
      if (!live) return;
      // No answer this time: what we knew still holds.
      if (next.status !== "waiting" || next.paid !== null) setState(next);
      if (next.status === "ready" || next.status === "failed" || next.status === "withdrawn") forgetHeldForm();
      if (next.status === "failed") timer = setTimeout(ask, FAILED_MS);
      else if (next.status === "waiting") timer = setTimeout(ask, Date.now() - since.current > LONG_MS ? LATER_MS : EVERY_MS);
    };
    ask();
    return () => {
      live = false;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const finish = useCallback(() => setVerified(true), []);

  if (verified) return <AccountReady />;
  if (state.status === "ready") {
    return <AgentVerifyPinStep next={finish} skip={finish} email={state.email} siteName={null} />;
  }

  if (state.status === "withdrawn" && !state.free) {
    return (
      <div className="sx-card-page">
        <p className="sx-auth-kicker">{tx("Sign up")}</p>
        <h1 className="sx-auth-h">{tx("Payment cancelled")}</h1>
        <p className="sx-auth-sub">
          {tx("You paid, then cancelled at PayFast before your account was made. Our team has been told about your payment.")}
        </p>
        <Help />
      </div>
    );
  }

  if (state.status === "withdrawn" || state.status === "cancelled" || state.status === "none" || state.status === "made") {
    const [title, body, href, label] =
      state.status === "cancelled" || state.status === "withdrawn"
        ? ["Payment cancelled", "Nothing was charged. You can sign up again any time.", "/register", "Sign up again"]
        : state.status === "made"
          ? ["Your account is ready", "Log in with the email and password you chose.", "/login", "Log in"]
          : ["Nothing to finish here", "This sign-up has finished, or was started in another browser.", "/login", "Log in"];
    return (
      <div className="sx-card-page">
        <p className="sx-auth-kicker">{tx("Sign up")}</p>
        <h1 className="sx-auth-h">{tx(title)}</h1>
        <p className="sx-auth-sub">{tx(body)}</p>
        <a className="sx-submit" href={href}>{tx(label)}</a>
      </div>
    );
  }

  const failed = state.status === "failed";
  const paid = failed || state.paid === true;
  const late = failed || long;
  const free = state.free;
  return (
    <div className="sx-card-page" role="status">
      <p className="sx-auth-kicker">{tx("Sign up")}</p>
      <h1 className="sx-auth-h">
        {tx(!paid ? "Waiting for PayFast" : free ? "Your card is saved" : late ? "We have your payment" : "Payment received")}
      </h1>
      <p className="sx-auth-sub">
        {tx(
          failed
            ? "Your account isn't ready yet. We know about it and we're working on it."
            : paid
              ? late
                ? "Your account is taking longer than usual. We keep trying until it's ready."
                : "We're making your account. This takes a few seconds."
              : late
                ? free
                  ? "PayFast hasn't told us yet that your card is saved, so your account isn't made yet."
                  : "PayFast hasn't told us about a payment yet, so your account isn't made yet."
                : free
                  ? "PayFast is telling us that your card is saved. This takes a few seconds."
                  : "PayFast is telling us about your payment. This takes a few seconds.",
        )}
      </p>
      {late ? (
        <>
          <dl className="sx-next">
            {!paid && (
              <div>
                <dt>{tx(free ? "If you stopped before saving your card" : "If you stopped before paying")}</dt>
                <dd>{tx("Nothing was charged. Go back and sign up again.")}</dd>
              </div>
            )}
            <div>
              <dt>
                {tx(
                  free
                    ? paid
                      ? "You don't need to sign up again"
                      : "If you saved your card, don't sign up again"
                    : paid
                      ? "You don't need to sign up or pay again"
                      : "If you paid, don't sign up again",
                )}
              </dt>
              <dd>
                {free && <>{tx("Nothing was charged today.")} </>}
                {free && !paid && <>{tx("PayFast tells us again by itself.")} </>}
                {state.email
                  ? fillIn(tx("We'll email you at {email} when your account is ready."), { email: state.email })
                  : tx("We'll email you when your account is ready.")}
              </dd>
            </div>
            <div>
              <dt>{tx("You can close this page")}</dt>
              <dd>{tx("If you keep it open, it takes you on as soon as your account is ready.")}</dd>
            </div>
          </dl>
          {!paid && <a className="sx-submit" href="/register">{tx("Back to sign up")}</a>}
          {paid && <Help />}
        </>
      ) : (
        <div className="sx-shimmers" aria-hidden="true">
          <span className="sx-shimmer" />
          <span className="sx-shimmer" />
        </div>
      )}
    </div>
  );
}
