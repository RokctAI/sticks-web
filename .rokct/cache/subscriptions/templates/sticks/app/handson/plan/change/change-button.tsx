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

// Goes to PayFast with the plan that was picked.

import { useState } from "react";

import { tx } from "@/app/lib/i18n/phrases";
import { postTo } from "@/components/custom/post-to";

import { changePlan } from "../actions";

export function ChangeButton({ plan, today, label }: { plan: string; today: number; label: string }) {
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    setProblem("");
    const out = await changePlan(plan, today).catch(() => ({ problem: "That didn't work just now. Nothing was taken. Try again in a minute." }));
    if ("payment" in out) return postTo(out.payment.url, out.payment.fields);
    setBusy(false);
    setProblem(out.problem);
  };
  return (
    <div className="work-steps">
      <button type="button" disabled={busy} className={`hub-btn${busy ? " is-busy" : ""}`} onClick={go}>
        {label}
      </button>
      {problem && !busy && (
        <p role="alert" className="work-problem">
          {tx(problem)}
        </p>
      )}
    </div>
  );
}
