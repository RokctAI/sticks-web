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

// The shared page of a new person's link (agent queue item 514): the login
// page's card. A site with its own look installs its own view here
// (agent_sdk's Sticks block does) over the same steps.

import Link from "next/link";

import type { InviteResult } from "@/app/(auth)/invite";
import { SiteShell, SiteShellLogo } from "@/components/custom/site-shell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShimmerMark } from "@/components/ui/loading-shapes";
import t from "@/app/lib/i18n";

import { useJoin } from "./use-join";

const CONTROL = "bg-background text-md md:text-sm border border-input";
const BUTTON =
  "flex w-full items-center justify-center gap-3 rounded-lg bg-primary py-2.5 font-semibold text-primary-foreground shadow-md hover:bg-primary/90 disabled:opacity-60";

const PROBLEMS = {
  dead: () => t("auth.join_problem_dead"),
  closed: () => t("auth.join_problem_closed"),
  taken: () => t("auth.join_problem_taken"),
  name: () => t("auth.join_problem_name"),
  short: () => t("auth.reset_problem_short"),
  wait: () => t("auth.reset_problem_wait"),
  later: () => t("auth.reset_problem_later"),
};

export function JoinView({ linkKey, found }: { linkKey: string; found: InviteResult }) {
  const join = useJoin(linkKey, found);
  const problem = join.problem && PROBLEMS[join.problem]();

  return (
    <SiteShell>
      <div className="flex flex-1 flex-col items-center justify-center bg-background p-4">
        <div className="w-full max-w-md space-y-8">
          <div className="flex flex-col items-center text-center">
            <div className="mb-4">
              <SiteShellLogo size={56} />
            </div>
            {join.invite && <p className="text-sm font-semibold text-muted-foreground">{join.invite.business}</p>}
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              {join.invite ? t("auth.join_title") : t("auth.join_dead_title")}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {join.invite
                ? t("auth.join_sub").replace("{business}", () => join.invite!.business).replace("{email}", () => join.invite!.email)
                : problem}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card p-8 shadow-xl">
            {join.invite ? (
              <form
                className="flex flex-col gap-4"
                aria-busy={join.busy}
                onSubmit={(event) => {
                  event.preventDefault();
                  void join.save();
                }}
              >
                {/* So a password manager saves the password under this email. */}
                <input type="email" name="email" autoComplete="username" value={join.invite.email} readOnly hidden />
                <div className="flex flex-col gap-2">
                  <Label htmlFor="name">{t("auth.join_name")}</Label>
                  <Input id="name" name="name" autoComplete="name" required maxLength={80} value={join.name}
                    onChange={(e) => join.setName(e.target.value)} className={CONTROL} />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="password">{t("auth.join_password")}</Label>
                  <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8}
                    value={join.password} onChange={(e) => join.setPassword(e.target.value)} className={CONTROL} />
                </div>
                {problem && <p role="alert" className="text-center text-sm text-red-500">{problem}</p>}
                <button type="submit" className={BUTTON} disabled={join.busy}>
                  {t("auth.join_save")}
                  {join.busy && <ShimmerMark />}
                </button>
              </form>
            ) : (
              <Link href="/login" className={BUTTON}>{t("auth.sign_in")}</Link>
            )}
          </div>
        </div>
      </div>
    </SiteShell>
  );
}
