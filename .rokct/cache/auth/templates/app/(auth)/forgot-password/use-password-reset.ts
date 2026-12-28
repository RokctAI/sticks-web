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

// The steps of "Forgot password?" (queue item 446), without any look of its
// own, so a site that draws the page its own way (usesticks.com) runs the
// very same steps as the shared page: email, then code and new password, then
// done.

import { useState } from "react";

import {
  confirmPasswordReset,
  requestPasswordReset,
  type PasswordResetProblem,
  type PasswordResetResult,
} from "@/app/(auth)/password-reset";
import { cleanCode } from "@/app/(auth)/two-factor";

export type PasswordResetStep = "email" | "code" | "done";

export function usePasswordReset() {
  const [step, setStep] = useState<PasswordResetStep>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"send" | "save" | null>(null);
  const [problem, setProblem] = useState<PasswordResetProblem | null>(null);
  /** Another code was asked for: only the newest one works. */
  const [sentAgain, setSentAgain] = useState(false);

  const run = async (what: "send" | "save", ask: () => Promise<PasswordResetResult>) => {
    if (busy) return false;
    setBusy(what);
    setProblem(null);
    setSentAgain(false);
    let result: PasswordResetResult;
    try {
      result = await ask();
    } catch {
      result = { ok: false, why: "later" }; // this site itself could not be reached
    }
    setBusy(null);
    if (!result.ok) setProblem(result.why);
    return result.ok;
  };

  return {
    step,
    email,
    code,
    password,
    busy,
    problem,
    sentAgain,
    setEmail: (value: string) => {
      setEmail(value);
      setProblem(null);
    },
    setCode: (value: string) => {
      setCode(cleanCode(value));
      setProblem(null);
    },
    setPassword: (value: string) => {
      setPassword(value);
      setProblem(null);
    },
    /** Step 1: send the code, and on to the code step. */
    send: async () => {
      if (await run("send", () => requestPasswordReset({ email }))) setStep("code");
    },
    /** On the code step: send another one. */
    sendAgain: async () => {
      if (await run("send", () => requestPasswordReset({ email }))) {
        setCode("");
        setSentAgain(true);
      }
    },
    /** Step 2: save the new password. */
    save: async () => {
      if (await run("save", () => confirmPasswordReset({ email, code, password }))) {
        setCode("");
        setPassword("");
        setStep("done");
      }
    },
    /** Back to the email, to type another one. */
    otherEmail: () => {
      setCode("");
      setProblem(null);
      setSentAgain(false);
      setStep("email");
    },
  };
}
