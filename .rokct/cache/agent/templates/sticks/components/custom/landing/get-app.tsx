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

// usesticks.com/download/android and /download/windows: the button, and what
// the phone or computer says before it opens a file that doesn't come from
// its own store (agent queue item 1167). The first thing a new person met
// after signing up was a warning that nobody had told them about. The words
// are in ./get-app-words.ts. Every Get the app button
// leads here; the file itself is /download/<platform>/file.

import { headers } from "next/headers";

import { HiddenEmail } from "@/components/custom/hidden-email.client";
import { STICKS_HELP, STICKS_SIGN_UP } from "@/components/custom/landing/sticks-landing-config";
import { GET_APP, otherDevice, type GetAppPlatform } from "@/components/custom/landing/get-app-words";
import { loadDownloads } from "@/components/custom/landing/sticks-sources.server";
import { SiteShell } from "@/components/custom/site-shell";
import { tx } from "@/app/lib/i18n/phrases";

export async function GetApp({ platform }: { platform: GetAppPlatform }) {
  const page = GET_APP[platform];
  const [downloads, sent] = await Promise.all([loadDownloads(), headers()]);
  const file = downloads[platform];
  const size = file?.sizeMb ? ` ${file.sizeMb} MB.` : "";
  const elsewhere = otherDevice(platform, sent.get("user-agent") ?? "");
  return (
    <SiteShell>
      <div className="sx-card-page sx-get-app">
        <p className="sx-auth-kicker">{tx("Get the app")}</p>
        <h1 className="sx-auth-h">{tx(page.title)}</h1>
        {elsewhere && <p className="sx-auth-sub">{tx(elsewhere)}</p>}
        <a className="sx-submit" href={`/download/${platform}/file`} rel="noopener" data-download-file={platform}>
          {tx(page.button)}
        </a>
        {file && downloads.version && (
          <p className="sx-card-note">
            {tx("Version")} {downloads.version.replace(/^v/, "")}.{size}
          </p>
        )}
        <p className="sx-auth-sub">{tx(page.before)}</p>
        <dl className="sx-next">
          {page.steps.map(([says, act]) => (
            <div key={says}>
              <dt>{tx(says)}</dt>
              <dd>{tx(act)}</dd>
            </div>
          ))}
          <div>
            <dt>{tx("Then open Sticks and sign in")}</dt>
            <dd>
              {tx("Use the email you signed up with. We'll send it a code the first time, so look in spam too. Then type your password.")} {tx("New here?")} <a href={STICKS_SIGN_UP}>{tx("Sign up")}</a>
            </dd>
          </div>
        </dl>
        <p className="sx-auth-alt sx-help">
          {tx("Only trust a file you got on this page. If anything says that it found a virus, stop and write to")}{" "}
          <HiddenEmail {...STICKS_HELP} />
        </p>
      </div>
    </SiteShell>
  );
}
