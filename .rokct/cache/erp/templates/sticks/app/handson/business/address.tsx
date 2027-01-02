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

// The business's own address, as its quotes and invoices say it (agent queue
// item 1218): typed as on an envelope, by whoever runs the business.

import { useState, useTransition, type FormEvent } from "react";

import { tx } from "@/app/lib/i18n/phrases";

import { saveAddress } from "./actions";

export function Address({ address }: { address: string }) {
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const typed = String(new FormData(e.currentTarget).get("address") ?? "");
    start(async () => {
      const out = await saveAddress(typed);
      setProblem(out?.problem ?? "");
    });
  };
  return (
    <section className="hub-card work-card">
      <form onSubmit={submit} onChange={() => setProblem("")} className="work-fields" noValidate>
        <div className="work-field">
          <label htmlFor="own-address">{tx("Your address")}</label>
          <textarea id="own-address" name="address" rows={4} maxLength={500} defaultValue={address} autoComplete="off" className="hub-input" />
          <small>{tx("Street, town and postal code, a line each.")}</small>
        </div>
        <button type="submit" disabled={busy} className={`hub-btn${busy ? " is-busy" : ""}`}>
          {tx("Save the address")}
        </button>
      </form>
      {problem && !busy && (
        <p role="alert" className="work-problem">
          {tx(problem)}
        </p>
      )}
    </section>
  );
}
