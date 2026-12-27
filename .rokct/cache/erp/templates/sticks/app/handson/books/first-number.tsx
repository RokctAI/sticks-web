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

// Which number the first quote or invoice gets: one of the business's own (a
// new business rarely likes to start at 1, and one that comes from an own
// system goes on from its numbers there), or 1. Asked once, of the owner or who keeps the books;
// the server decides both (api.erp.numbers.*).

import { useState } from "react";

import { tx } from "@/app/lib/i18n/phrases";

export function FirstNumber({ kind, suggest }: { kind: "quotes" | "invoices"; suggest: string }) {
  const [own, setOwn] = useState(true);
  return (
    <fieldset className="work-field">
      <legend>{tx(kind === "quotes" ? "Which number should your quotes start at?" : "Which number should your invoices start at?")}</legend>
      <div className="work-choice">
        <label>
          <input type="radio" name="numbers" value="own" checked={own} onChange={() => setOwn(true)} />
          <span>{tx("Choose my own number")}</span>
        </label>
        <label>
          <input type="radio" name="numbers" value="1" checked={!own} onChange={() => setOwn(false)} />
          <span>{tx("Start at 1")}</span>
        </label>
      </div>
      {own ? (
        <>
          <input id="number" name="number" aria-label={tx("Your first number")} required maxLength={30} placeholder={suggest.replace(/\d+$/, "1001")} className="hub-input" autoComplete="off" />
          <small>{tx("Type it with its letters, or go on from your old numbers. After that the numbers only go up.")}</small>
        </>
      ) : (
        <>
          <input type="hidden" name="number" value={suggest} />
          <small>{tx("Your first one is {number}. After that the numbers only go up.").replace("{number}", suggest)}</small>
        </>
      )}
    </fieldset>
  );
}

/** The number somebody chose in the form, null when it wasn't asked, or "" when the box is empty. */
export const chosenNumber = (form: FormData) => (form.has("number") ? String(form.get("number")).trim() : null);
