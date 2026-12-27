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


// usesticks.com/join: the page the link of somebody an owner adds opens
// (queue item 514), drawn like the approved picture: the business, a big
// heading, a name, a password and one button. The steps and the calls are
// auth_sdk's own (join/use-join.ts); only the look and the words are here.

"use client";

import type { InviteResult } from "@/app/(auth)/invite";
import { useJoin } from "@/app/(auth)/join/use-join";
import { SiteShell } from "@/components/custom/site-shell";
import { ShimmerMark } from "@/components/ui/loading-shapes";
import { tx } from "@/app/lib/i18n/phrases";

const PROBLEMS = {
  dead: () => tx("It works once, and stops after 7 days. If you already used it, sign in. Otherwise ask the person who sent it for a new one."),
  closed: () => tx("This business can't add people right now. Ask the person who sent the link."),
  taken: () => tx("This email already signs in to another business. Ask the person who sent the link to use another email of yours."),
  name: () => tx("Type your name."),
  short: () => tx("Your password needs at least 8 characters."),
  wait: () => tx("Too many tries. Wait a few minutes, then try again."),
  later: () => tx("Something went wrong on our side. Try again in a minute."),
};

export function JoinView({ linkKey, found }: { linkKey: string; found: InviteResult }) {
  const join = useJoin(linkKey, found);
  const problem = join.problem && PROBLEMS[join.problem]();

  if (!join.invite) {
    return (
      <SiteShell>
        <div className="sx-split">
          <div className="sx-split-copy">
            <h1 className="sx-auth-h">{join.problem === "dead" ? tx("This link opens nothing.") : tx("This link doesn't work now.")}</h1>
          </div>
          <div className="sx-auth-form" role="status">
            <p className="sx-reset-note">{problem}</p>
            <a className="sx-submit sx-reset-done" href="/login">{tx("Sign in")}</a>
          </div>
        </div>
      </SiteShell>
    );
  }

  const { business, email } = join.invite;
  return (
    <SiteShell>
      <div className="sx-split">
        <div className="sx-split-copy">
          <p className="sx-auth-kicker">{business}</p>
          <h1 className="sx-auth-h">{tx("Choose your password.")}</h1>
        </div>
        <form
          className="sx-auth-form"
          aria-busy={join.busy}
          onSubmit={(event) => {
            event.preventDefault();
            void join.save();
          }}
        >
          <p className="sx-reset-note">
            {tx("You sign in to {business} with {email} and this password.").replace("{business}", () => business).replace("{email}", () => email)}
          </p>
          {/* So a password manager saves the password under this email. */}
          <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
          <label className="sx-field">
            <span>{tx("Your name")}</span>
            <input name="name" autoComplete="name" required maxLength={80} value={join.name} onChange={(e) => join.setName(e.target.value)} />
          </label>
          <label className="sx-field">
            <span>{tx("Password (at least 8 characters)")}</span>
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={join.password}
              onChange={(e) => join.setPassword(e.target.value)}
            />
          </label>
          {problem && <p className="sx-error" role="alert">{problem}</p>}
          <button className="sx-submit" type="submit" disabled={join.busy}>
            {tx("Save and sign in")}
            {join.busy && <ShimmerMark className="ml-3" />}
          </button>
        </form>
      </div>
    </SiteShell>
  );
}
