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

// The shared "Forgot password?" page (queue item 446): the login page's card
// with the reset's three steps. A site with its own look installs its own view
// here (agent_sdk's Sticks block does) over the same steps.

import Link from "next/link";
import type { FormEvent, ReactNode } from "react";

import { withReturnPath } from "@/app/(auth)/return-to";
import { SiteShell, SiteShellLogo } from "@/components/custom/site-shell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShimmerMark } from "@/components/ui/loading-shapes";
import t from "@/app/lib/i18n";

import { usePasswordReset } from "./use-password-reset";

const CONTROL = "bg-background text-md md:text-sm border border-input";
const BUTTON =
  "flex w-full items-center justify-center gap-3 rounded-lg bg-primary py-2.5 font-semibold text-primary-foreground shadow-md hover:bg-primary/90 disabled:opacity-60";
const QUIET = "font-semibold text-primary hover:text-primary/80 disabled:opacity-60";

const PROBLEMS = {
  email: () => t("auth.reset_problem_email"),
  code: () => t("auth.reset_problem_code"),
  short: () => t("auth.reset_problem_short"),
  wait: () => t("auth.reset_problem_wait"),
  later: () => t("auth.reset_problem_later"),
};

/** `next`: the same-site path to land on after signing in, carried along. */
export function ForgotPasswordView({ next = null }: { next?: string | null } = {}) {
  const reset = usePasswordReset();
  const signIn = withReturnPath("/login", next);
  const on = (act: () => Promise<void>) => (event: FormEvent) => {
    event.preventDefault();
    void act();
  };
  const error = reset.problem && (
    <p role="alert" className="text-center text-sm text-red-500">
      {PROBLEMS[reset.problem]()}
    </p>
  );
  const button = (label: ReactNode, waits: boolean) => (
    <button type="submit" className={BUTTON} disabled={reset.busy !== null}>
      {label}
      {waits && <ShimmerMark />}
    </button>
  );
  const [title, sub] = {
    email: [t("auth.reset_title"), t("auth.reset_sub")],
    code: [t("auth.reset_code_title"), t("auth.reset_code_sub")],
    done: [t("auth.reset_done_title"), t("auth.reset_done_sub")],
  }[reset.step];

  return (
    <SiteShell>
      <div className="flex flex-1 flex-col items-center justify-center bg-background p-4">
        <div className="w-full max-w-md space-y-8">
          <div className="flex flex-col items-center text-center">
            <div className="mb-4">
              <SiteShellLogo size={56} />
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">{title}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{sub}</p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-8 shadow-xl">
            {reset.step === "email" && (
              <form onSubmit={on(reset.send)} className="flex flex-col gap-4" aria-busy={reset.busy !== null}>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="email">{t("auth.email")}</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={reset.email}
                    onChange={(e) => reset.setEmail(e.target.value)}
                    className={CONTROL}
                  />
                </div>
                {error}
                {button(t("auth.reset_send"), reset.busy === "send")}
              </form>
            )}

            {reset.step === "code" && (
              <form onSubmit={on(reset.save)} className="flex flex-col gap-4" aria-busy={reset.busy !== null}>
                {/* So a password manager saves the new password under this email. */}
                <input type="email" name="email" autoComplete="username" value={reset.email} readOnly hidden />
                <div className="flex flex-col gap-2">
                  <Label htmlFor="code">{t("auth.reset_code_label")}</Label>
                  <Input
                    id="code"
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    required
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={reset.code}
                    onChange={(e) => reset.setCode(e.target.value)}
                    className={`${CONTROL} text-center font-mono text-lg tracking-[0.5em]`}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="password">{t("auth.reset_new_password")}</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={reset.password}
                    onChange={(e) => reset.setPassword(e.target.value)}
                    className={CONTROL}
                  />
                  <span className="text-xs text-muted-foreground">{t("auth.reset_new_password_hint")}</span>
                </div>
                {error}
                {reset.sentAgain && (
                  <p role="status" className="text-center text-sm text-muted-foreground">
                    {t("auth.reset_sent_again")}
                  </p>
                )}
                {button(t("auth.reset_save"), reset.busy === "save")}
                <div className="flex flex-wrap justify-between gap-2 text-sm">
                  <button type="button" className={QUIET} onClick={() => void reset.sendAgain()} disabled={reset.busy !== null}>
                    {t("auth.reset_send_again")}
                  </button>
                  <button type="button" className={QUIET} onClick={reset.otherEmail} disabled={reset.busy !== null}>
                    {t("auth.reset_other_email")}
                  </button>
                </div>
              </form>
            )}

            {reset.step === "done" ? (
              <Link href={signIn} className={BUTTON}>
                {t("auth.sign_in")}
              </Link>
            ) : (
              <div className="mt-6 text-center text-sm">
                <Link href={signIn} className={QUIET}>
                  {t("auth.reset_back")}
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </SiteShell>
  );
}
