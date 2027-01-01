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

// The small line "Powered by Sticks" on the pictures of its quotes and
// invoices: a business on a bigger plan switches it off and on (Ray 2027-01-01).

import { useState, useTransition } from "react";

import { tx } from "@/app/lib/i18n/phrases";

import { switchLine } from "./actions";

export function PaperLine({ on }: { on: boolean }) {
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  return (
    <section className="hub-card work-card">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2>{tx("Powered by Sticks")}</h2>
          <p className="hub-muted">{tx("A small line at the foot of the pictures you share.")}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={tx("Powered by Sticks")}
          className="hub-switch"
          disabled={busy}
          onClick={() =>
            start(async () => {
              const out = await switchLine(!on);
              setProblem(out?.problem ?? "");
            })
          }
        />
      </div>
      {problem && !busy && (
        <p role="alert" className="work-problem">
          {tx(problem)}
        </p>
      )}
    </section>
  );
}
