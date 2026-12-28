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

// One press on the plan: stay with the plan you have, or stop it.

import { useState, useTransition } from "react";

import { tx } from "@/app/lib/i18n/phrases";

import { keepPlan, stopPlan } from "./actions";

function Press({ label, quiet, run }: { label: string; quiet?: boolean; run: () => Promise<{ problem?: string }> }) {
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  return (
    <div className="work-steps">
      <button
        type="button"
        disabled={busy}
        className={`hub-btn${quiet ? " hub-btn-quiet" : ""}${busy ? " is-busy" : ""}`}
        onClick={() => start(async () => setProblem((await run())?.problem ?? ""))}
      >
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

export const KeepPlan = ({ name }: { name: string }) => <Press quiet label={tx("Stay on {plan}").replace("{plan}", name)} run={keepPlan} />;
export const StopPlan = ({ name }: { name: string }) => <Press label={tx("Stop {plan}").replace("{plan}", name)} run={stopPlan} />;
