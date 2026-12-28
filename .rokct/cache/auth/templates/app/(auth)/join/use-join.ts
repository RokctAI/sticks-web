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

// The steps of the page a new person's link opens (agent queue item 514),
// without any look of its own, so a site that draws the page its own way
// (usesticks.com) runs the very same steps as the shared page.

import { useState } from "react";

import { joinBusiness, type InviteResult, type JoinProblem, type JoinResult } from "@/app/(auth)/invite";

/** Problems that end the link: there is nothing left to fill in. */
const ENDS: JoinProblem[] = ["dead", "taken"];

export function useJoin(linkKey: string, found: InviteResult) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<JoinProblem | null>(found.ok ? null : found.why);

  return {
    /** Who it is for; null when the link opens nothing. */
    invite: found.ok && !(problem && ENDS.includes(problem)) ? found.invite : null,
    name,
    password,
    busy,
    problem,
    setName: (value: string) => {
      setName(value);
      setProblem(null);
    },
    setPassword: (value: string) => {
      setPassword(value);
      setProblem(null);
    },
    save: async () => {
      if (busy) return;
      setBusy(true);
      setProblem(null);
      let result: JoinResult;
      try {
        result = await joinBusiness({ key: linkKey, name, password });
      } catch {
        result = { ok: false, why: "later" }; // this site itself could not be reached
      }
      if (!result.ok) {
        setBusy(false);
        setProblem(result.why);
        return;
      }
      // A whole new page, so that it is read with the new session. /login sends a signed-in person on to their home.
      window.location.assign("/login");
    },
  };
}
