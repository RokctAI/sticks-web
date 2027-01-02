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

"use server";

// The owner's own word on the business's VAT number. It is the call that the
// chief of staff's tool makes too (agent pulsar/cmds_ported.py), so the number
// is checked the same way and kept in the same place.

import { redirect } from "next/navigation";

import { NOT_DONE, type BankDetails } from "../books/kinds";
import { getPanel } from "../person";
import { ask } from "../work/result";

export async function saveVatNumber(number: string, before: string, from?: string): Promise<{ problem?: string }> {
  await getPanel();
  const out = await ask<{ status?: string; message?: string; vat_number?: string | null }>("api.sticks.set_vat_number", { vat_number: String(number).slice(0, 40), ...(from === undefined ? {} : { vat_from: String(from).slice(0, 10) }) });
  if (typeof out === "string") return { problem: NOT_DONE[out] };
  if (out.status !== "success") return { problem: out.message ?? NOT_DONE.failed };
  redirect(`/handson/business?done=${!out.vat_number ? "off" : before ? "changed" : "on"}`);
}

// Where customers pay (agent queue item 1168). The server takes a change only
// from an owner, with a code it emails them for exactly these details.
const details = (typed: BankDetails) => Object.fromEntries((["name", "bank", "number", "branch"] as const).map((k) => [k, String(typed?.[k] ?? "").slice(0, 140)]));

export async function sendBankCode(typed: BankDetails): Promise<{ problem?: string; to?: string }> {
  await getPanel();
  const out = await ask<{ problem?: string; sent_to?: string }>("api.erp.own_bank.send_code", { values: details(typed) });
  if (typeof out === "string") return { problem: NOT_DONE[out] };
  return out.problem ? { problem: out.problem } : { to: out.sent_to ?? "" };
}

export async function saveBankAccount(typed: BankDetails, code: string): Promise<{ problem?: string }> {
  await getPanel();
  const out = await ask<{ problem?: string }>("api.erp.own_bank.save", { values: details(typed), code: String(code).slice(0, 12) });
  if (typeof out === "string") return { problem: out === "failed" ? NOT_DONE.unsure : NOT_DONE[out] };
  if (out.problem) return { problem: out.problem };
  redirect("/handson/business?done=bank");
}

// The business's own logo or wordmark (Ray 2027-01-01). The server checks the
// picture and builds it anew; v is for the menu, which shows it too.
type Kept = { problem?: string; version?: string };
const shown = (out: Kept) => `/handson/business?done=${out.version ? "logo" : "logo-off"}&v=${encodeURIComponent(out.version || "none")}`;

export async function saveLogo(picture: string): Promise<{ problem?: string }> {
  await getPanel();
  const out = await ask<Kept>("api.erp.own_logo.save", { file: String(picture) });
  if (typeof out === "string") return { problem: NOT_DONE[out] };
  if (out.problem) return { problem: out.problem };
  redirect(shown(out));
}

export async function removeLogo(): Promise<{ problem?: string }> {
  await getPanel();
  const out = await ask<Kept>("api.erp.own_logo.remove", {});
  if (typeof out === "string") return { problem: NOT_DONE[out] };
  if (out.problem) return { problem: out.problem };
  redirect(shown(out));
}

// The business's own address, on its quotes and invoices (agent queue item 1218).
export async function saveAddress(address: string): Promise<{ problem?: string }> {
  await getPanel();
  const out = await ask<{ problem?: string; address?: string }>("api.erp.own_address.save", { address: String(address).slice(0, 500) });
  if (typeof out === "string") return { problem: NOT_DONE[out] };
  if (out.problem) return { problem: out.problem };
  redirect(`/handson/business?done=${out.address ? "address" : "address-off"}`);
}

// The small line "Powered by Sticks" on the pictures of its quotes and invoices,
// where the plan has a switch for it. The server says which plan has.
export async function switchLine(on: boolean): Promise<{ problem?: string }> {
  await getPanel();
  const out = await ask<Kept>("api.erp.paper_line.save", { on: on ? 1 : 0 });
  if (typeof out === "string") return { problem: NOT_DONE[out] };
  if (out.problem) return { problem: out.problem };
  redirect(`/handson/business?done=${on ? "line" : "line-off"}`);
}
