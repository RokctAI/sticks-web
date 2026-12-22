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

// usesticks.com "Forgot password?" (queue item 446), drawn like the approved
// sign-in beside it: the Sticks header, a big heading, boxes and a full-width
// pill on the plain paper page. The steps and the calls are auth_sdk's own
// (forgot-password/use-password-reset.ts); only the look and the words are here.

"use client";

import type { FormEvent, ReactNode } from "react";

import { withReturnPath } from "@/app/(auth)/return-to";
import { usePasswordReset } from "@/app/(auth)/forgot-password/use-password-reset";
import { SiteShell } from "@/components/custom/site-shell";
import { ShimmerMark } from "@/components/ui/loading-shapes";
import { tx } from "@/app/lib/i18n/phrases";

const PROBLEMS = {
  email: () => tx("That doesn't look like an email address."),
  code: () => tx("That code didn't work. Check it, or send a new one."),
  short: () => tx("Your new password needs at least 8 characters."),
  wait: () => tx("Too many tries. Wait a few minutes, then try again."),
  later: () => tx("Something went wrong on our side. Try again in a minute."),
};

export function ForgotPasswordView({ next = null }: { next?: string | null } = {}) {
  const reset = usePasswordReset();
  const { step, busy, problem } = reset;
  const signIn = withReturnPath("/login", next);
  const on = (act: () => Promise<void>) => (event: FormEvent) => {
    event.preventDefault();
    void act();
  };
  const heading = {
    email: tx("Choose a new password."),
    code: tx("Check your email."),
    done: tx("Your new password is saved."),
  }[step];
  const error = problem && (
    <p className="sx-error" role="alert">{PROBLEMS[problem]()}</p>
  );
  const button = (label: ReactNode, waits: boolean) => (
    <button className="sx-submit" type="submit" disabled={busy !== null}>
      {label}
      {waits && <ShimmerMark className="ml-3" />}
    </button>
  );

  return (
    <SiteShell>
      <div className="sx-split">
        <div className="sx-split-copy">
          <p className="sx-auth-kicker">{tx("Forgot password?")}</p>
          <h1 className="sx-auth-h">{heading}</h1>
        </div>

        {step === "email" && (
          <form className="sx-auth-form" onSubmit={on(reset.send)} aria-busy={busy !== null}>
            <p className="sx-reset-note">{tx("Type your email and we'll send you a 6-digit code.")}</p>
            <label className="sx-field">
              <span>{tx("Email")}</span>
              <input name="email" type="email" autoComplete="email" required value={reset.email} onChange={(e) => reset.setEmail(e.target.value)} />
            </label>
            {error}
            {button(tx("Send me a code"), busy === "send")}
            <div className="sx-auth-links">
              <a href={signIn}>{tx("Back to sign in")}</a>
            </div>
          </form>
        )}

        {step === "code" && (
          <form className="sx-auth-form" onSubmit={on(reset.save)} aria-busy={busy !== null}>
            <p className="sx-reset-note">
              {tx("If that email has an account, a 6-digit code is on its way. It works once, for 10 minutes.")}
            </p>
            {/* So a password manager saves the new password under this email. */}
            <input type="email" name="email" autoComplete="username" value={reset.email} readOnly hidden />
            <label className="sx-field">
              <span>{tx("6-digit code")}</span>
              <input
                className="sx-code"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                required
                pattern="[0-9]{6}"
                maxLength={6}
                value={reset.code}
                onChange={(e) => reset.setCode(e.target.value)}
              />
            </label>
            <label className="sx-field">
              <span>{tx("New password (at least 8 characters)")}</span>
              <input
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={reset.password}
                onChange={(e) => reset.setPassword(e.target.value)}
              />
            </label>
            {error}
            {reset.sentAgain && (
              <p className="sx-reset-note" role="status">{tx("We've sent a new code. Only the newest one works.")}</p>
            )}
            {button(tx("Save new password"), busy === "save")}
            <div className="sx-auth-links">
              <button type="button" onClick={() => void reset.sendAgain()} disabled={busy !== null}>{tx("Send a new code")}</button>
              <button type="button" onClick={reset.otherEmail} disabled={busy !== null}>{tx("Use another email")}</button>
            </div>
          </form>
        )}

        {step === "done" && (
          <div className="sx-auth-form" role="status">
            <p className="sx-reset-note">{tx("You're signed out everywhere else. Sign in with your new password.")}</p>
            <a className="sx-submit sx-reset-done" href={signIn}>{tx("Sign in")}</a>
          </div>
        )}
      </div>
    </SiteShell>
  );
}
