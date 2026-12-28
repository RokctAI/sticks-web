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

// usesticks.com's emailed-code step after sign-up (queue items 407 and 552),
// drawn like "Forgot password?" beside it: a big heading, one box for the
// code, a full-width pill and two links. The hub's calls are
// app/(auth)/agent-onboarding-pin.ts. When the code is late a quiet line says
// where to look; after a new code it says whether the one before still works;
// and somebody who mistyped their email can put it right here, because a paid
// plan is paid by then and the form is behind them.

"use client";

import { useEffect, useState, type FormEvent } from "react";

import type { RegisterStepProps } from "@/components/custom/auth/register-registry";
import {
  changeOnboardingEmail,
  onboardingPinState,
  resendOnboardingPin,
  verifyOnboardingPin,
} from "@/app/(auth)/agent-onboarding-pin";
import { ShimmerMark } from "@/components/ui/loading-shapes";
import { tx } from "@/app/lib/i18n/phrases";

const LENGTH = 6;
/** A code that isn't there after this long gets a line that says where to look. */
const LATE_MS = 60000;

export default function SticksEmailCodeStep({ next, email }: RegisterStepProps) {
  const [ready, setReady] = useState(false);
  const [address, setAddress] = useState(email);
  const [typed, setTyped] = useState("");
  const [other, setOther] = useState(false);
  const [canChange, setCanChange] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"verify" | "send" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [late, setLate] = useState(false);
  const [wait, setWait] = useState(0);
  const [sends, setSends] = useState(0);

  useEffect(() => {
    let live = true;
    onboardingPinState().then((state) => {
      if (!live) return;
      if (state.status === "none" || state.status === "verified") return next();
      if (state.status === "error") setError(state.error);
      if (state.status === "waiting") setCanChange(state.canChangeEmail);
      setReady(true);
    });
    return () => {
      live = false;
    };
  }, [next]);

  // Counted from the last code that was sent.
  useEffect(() => {
    setLate(false);
    const id = setTimeout(() => setLate(true), LATE_MS);
    return () => clearTimeout(id);
  }, [sends]);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const ask = async (what: "verify" | "send", call: () => ReturnType<typeof verifyOnboardingPin>, sent?: (both: boolean) => void) => {
    if (busy) return;
    setBusy(what);
    setError(null);
    setNotice(null);
    const state = await call();
    setBusy(null);
    if (state.status === "verified" || state.status === "none") next();
    else if (state.status === "error") setError(state.error);
    else if (state.status === "sent") {
      setCode("");
      setWait(state.resendAfter);
      setSends((n) => n + 1);
      sent?.(state.bothWork);
    }
  };
  const on = (act: () => Promise<void>) => (event: FormEvent) => {
    event.preventDefault();
    void act();
  };

  if (!ready) {
    return (
      <div className="sx-shimmers" aria-hidden="true">
        <span className="sx-shimmer" />
        <span className="sx-shimmer" />
      </div>
    );
  }

  const mmss = `${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, "0")}`;
  const problem = error && <p className="sx-error" role="alert">{tx(error)}</p>;

  return (
    <div className="sx-split">
      <div className="sx-split-copy">
        <p className="sx-auth-kicker">{tx("Sign up")}</p>
        <h1 className="sx-auth-h">{tx(other ? "Use another email." : "Check your email.")}</h1>
      </div>
      {other ? (
        <form
          className="sx-auth-form"
          aria-busy={busy !== null}
          onSubmit={on(() =>
            ask("send", () => changeOnboardingEmail(typed), () => {
              setAddress(typed.trim());
              setOther(false);
            }),
          )}
        >
          <p className="sx-reset-note">{tx("We'll send a new code there, and it's the email you sign in with from now on.")}</p>
          <label className="sx-field">
            <span>{tx("Email")}</span>
            <input name="email" type="email" autoComplete="email" required autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} />
          </label>
          {problem}
          <button className="sx-submit" type="submit" disabled={busy !== null}>
            {tx("Send me a code")}
            {busy === "send" && <ShimmerMark className="ml-3" />}
          </button>
          <div className="sx-auth-links">
            <button type="button" onClick={() => { setOther(false); setError(null); }}>{tx("Back to the code")}</button>
          </div>
        </form>
      ) : (
        <form
          className="sx-auth-form"
          aria-busy={busy !== null}
          onSubmit={on(() => ask("verify", () => verifyOnboardingPin(code)))}
        >
          <p className="sx-reset-note">
            {tx("We sent a 6-digit code to")} <strong className="sx-code-to">{address}</strong>
          </p>
          <label className="sx-field">
            <span>{tx("6-digit code")}</span>
            <input
              className="sx-code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              required
              aria-describedby="sx-code-note"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, LENGTH))}
            />
          </label>
          {problem || (
            <p id="sx-code-note" className="sx-code-note" role="status">
              {notice || tx(late ? "Not there yet? It can take a few minutes. Look in spam too." : "The code works for 15 minutes.")}
            </p>
          )}
          <button className="sx-submit" type="submit" disabled={busy !== null || code.length < LENGTH}>
            {tx("Verify email")}
            {busy === "verify" && <ShimmerMark className="ml-3" />}
          </button>
          <div className="sx-auth-links">
            <button
              type="button"
              disabled={busy !== null || wait > 0}
              onClick={() =>
                void ask("send", resendOnboardingPin, (both) =>
                  setNotice(tx(both ? "We've sent a new code. Either code works." : "We've sent a new code.")),
                )
              }
            >
              {wait > 0 ? `${tx("Send again in")} ${mmss}` : tx("Send a new code")}
            </button>
            {canChange && (
              <button type="button" disabled={busy !== null} onClick={() => { setTyped(address); setOther(true); setError(null); }}>
                {tx("Use another email")}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
