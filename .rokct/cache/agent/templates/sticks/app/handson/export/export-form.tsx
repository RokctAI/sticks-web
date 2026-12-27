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

// The business's name, typed, and the button that closes the account. The
// server compares the name again.

import { useActionState, useState } from "react";

import { tx } from "@/app/lib/i18n/phrases";

import { askExport, type Asked } from "./actions";

const plain = (words: string) => words.trim().replace(/\s+/g, " ").toLowerCase();

export function ExportForm({ business }: { business: string }) {
  const [state, send, sending] = useActionState<Asked, FormData>(askExport, {});
  const [typed, setTyped] = useState("");
  return (
    <form action={send} className="hub-card work-card">
      <div className="work-field">
        <label htmlFor="business">{tx("Type {name} to confirm").replace("{name}", business)}</label>
        <input id="business" name="name" required maxLength={140} autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} className="hub-input" />
      </div>
      <button type="submit" disabled={sending || plain(typed) !== plain(business)} className={`hub-btn${sending ? " is-busy" : ""}`}>
        {tx("Export and close my account")}
      </button>
      {state.problem && !sending && (
        <p role="alert" className="work-problem">
          {tx(state.problem)}
        </p>
      )}
    </form>
  );
}
