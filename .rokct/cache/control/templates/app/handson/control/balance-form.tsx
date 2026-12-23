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

import { useActionState, useEffect, useState } from "react";

import { typeBalance, type BalanceState } from "@/app/actions/handson/control/home/balance";
import { tx } from "@/app/lib/i18n/phrases";

/** Anthropic gives no balance to read, so a person types in what its page shows. */
export function BalanceForm({ typed, note }: { typed: boolean; note?: string }) {
  const [open, setOpen] = useState(!typed);
  const [state, save, saving] = useActionState<BalanceState, FormData>(typeBalance, {});
  // Kept: the page comes back with the new balance and its day.
  useEffect(() => {
    if (state.saved) setOpen(false);
  }, [state.saved]);
  if (!open) {
    return (
      <p className="home-typed">
        <span className="hub-muted">{note}</span>
        <button type="button" onClick={() => setOpen(true)}>
          {tx("Change")}
        </button>
      </p>
    );
  }
  return (
    <form action={save} className="home-type">
      <label htmlFor="anthropic-usd">{tx("What Anthropic's page shows now, in dollars")}</label>
      <div>
        <input id="anthropic-usd" name="usd" inputMode="decimal" autoComplete="off" required placeholder="420.50" />
        <button type="submit" disabled={saving} className={`hub-btn${saving ? " is-saving" : ""}`}>
          {tx("Save")}
        </button>
      </div>
      {state.problem && !saving && <p role="alert">{tx(state.problem)}</p>}
    </form>
  );
}
