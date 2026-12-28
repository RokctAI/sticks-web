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

// usesticks.com sign-in, drawn as Ray approved it (render
// site-login-page.png, 2026-12-14): the Sticks header, then on the plain
// paper page a "Sign in" title, "Your Sticks are waiting.", Email,
// Password, a full-width Sign in pill, "Forgot password?" on the left and
// "New here? Sign up" on the right. No card, no logo. Installed by the
// Sticks block over auth_sdk's login view; auth_sdk's page, login action
// and session stay as they are. The people who run the platform are asked for
// a code after the password: auth_sdk's own step takes the form's place.

"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { login, type ActionState } from "@/app/(auth)/actions";
import { withReturnPath } from "@/app/(auth)/return-to";
import { SiteShell } from "@/components/custom/site-shell";
import { TwoFactorStep, type TwoFactorPending } from "@/components/custom/two-factor-step";
import { tx } from "@/app/lib/i18n/phrases";

export function LoginView({ next = null, signup = true }: { next?: string | null; signup?: boolean } = {}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [state, formAction, pending] = useActionState<ActionState, FormData>(login, { status: "idle" });

  // Set while the platform waits for the code of the person signing in.
  const [twoFactor, setTwoFactor] = useState<TwoFactorPending | null>(null);
  // The server's line when a code step has to start again from the password.
  const [codeError, setCodeError] = useState<string | null>(null);

  const signedIn = useCallback(() => {
    if (next) router.replace(next);
    else router.refresh();
  }, [next, router]);

  useEffect(() => {
    if (state.status === "success") signedIn();
    else if (state.status === "two_factor" && state.twoFactor) setTwoFactor(state.twoFactor);
  }, [state, signedIn]);

  return (
    <SiteShell>
      <div className={twoFactor ? "sx-code-step" : "sx-split"}>
      {/* The code step has a title of its own. */}
      {!twoFactor && (
        <div className="sx-split-copy">
          <p className="sx-auth-kicker">{tx("Sign in")}</p>
          <h1 className="sx-auth-h">{tx("Your Sticks are waiting for you.")}</h1>
        </div>
      )}
      {twoFactor ? (
        <TwoFactorStep
          email={email}
          pending={twoFactor}
          onSignedIn={signedIn}
          onBack={(error) => {
            setTwoFactor(null);
            setCodeError(error ?? null);
          }}
          inputClassName="sx-code"
          buttonClassName="sx-submit"
        />
      ) : (
        <form
          className="sx-auth-form"
          action={(fd) => {
            setEmail(String(fd.get("email") ?? ""));
            setCodeError(null);
            formAction(fd);
          }}
        >
          <label className="sx-field">
            <span>{tx("Email")}</span>
            <input name="email" type="email" autoComplete="email" required defaultValue={email} />
          </label>
          <label className="sx-field">
            <span>{tx("Password")}</span>
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <button className="sx-submit" type="submit" disabled={pending}>
            {tx("Sign in")}
          </button>
          {(codeError || state.status === "failed") && (
            <p className="sx-error" role="alert">{codeError ?? tx((state.unanswered && state.error) || "That email and password don't match.")}</p>
          )}
          <div className="sx-auth-links">
            <a href={withReturnPath("/forgot-password", next)}>{tx("Forgot password?")}</a>
            {signup && (
              <span>
                {tx("New here?")} <a href={withReturnPath("/register", next)}>{tx("Sign up")}</a>
              </span>
            )}
          </div>
        </form>
      )}
      </div>
    </SiteShell>
  );
}
