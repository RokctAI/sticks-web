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

// The business's paperwork as its pages know it: what each kind is called,
// how it can stand and what can be done with it. The words of the server
// (pay erp/pulsar/src/pulsar_erp/by_hand.py) on the left, a person's on the
// right. Pure, so tests/by-hand-pages.test.mts runs it on its own.

import type { State } from "../work/parts";

export type Kind = "customers" | "products" | "quotes" | "invoices";

export interface Line {
  product: string | null;
  title: string;
  note: string;
  qty: number;
  price: number;
  amount: number;
}

/** One line of a list. */
export interface Brief {
  name: string;
  title: string;
  note?: string;
  amount: number;
  currency?: string;
  date?: string;
  /** The last day: a quote holds until then, an invoice is due then. */
  until?: string;
  state?: string;
  owed?: number | null;
}

/** One record, as api.erp.by_hand.get gives it. */
export interface Book extends Brief {
  currency: string;
  steps: Step[];
  email?: string;
  phone?: string;
  company?: boolean;
  price?: number;
  customer?: string;
  lines?: Line[];
  subtotal?: number;
  vat?: number;
  /** What a draft needs because of the VAT number: "add" or "remove" VAT, or a "number" the owner can still give. */
  vat_change?: "add" | "remove" | "number" | null;
  sent?: { to: string; at: string } | null;
  payments?: { name: string; date: string; amount: number; how: "bank" | "cash" }[];
  documents?: (Brief & { kind: Kind })[];
}

export interface Listed {
  rows: Brief[];
  more: boolean;
  currency: string;
  can_add: boolean;
}

/** The business itself, as api.erp.by_hand.business gives it. */
export interface Business {
  title: string;
  country: string;
  /** Empty for a business that isn't registered for VAT. */
  vat_number: string;
  /** The percentage a new quote or invoice gets. */
  vat_rate: number;
  can_change: boolean;
}

/** Why a step wasn't taken, when the server gave no words of its own. */
export const NOT_DONE = {
  closed: "This wasn't done. You don't have the rights for it, or the business's plan has ended.",
  gone: "It isn't there any more.",
  failed: "This didn't go through. Try again.",
  // The server may have finished after we stopped waiting: a payment written down twice is worse than a look.
  unsure: "We got no answer, so it may have gone through. Open this page again and look before you try once more.",
};

export type Step = "send" | "confirm" | "edit" | "remove" | "invoice" | "decline" | "cancel" | "paid";

export const KINDS: Record<Kind, { many: string; one: string; add: string; none: string; tabs?: { show: string; label: string }[] }> = {
  customers: { many: "Customers", one: "Customer", add: "New customer", none: "You have no customers here yet." },
  products: { many: "Products", one: "Product", add: "New product", none: "You have no products here yet. Add what you sell, and its price fills itself in on a quote." },
  quotes: {
    many: "Quotes",
    one: "Quote",
    add: "New quote",
    none: "You have no quotes here yet.",
    tabs: [
      { show: "", label: "All" },
      { show: "draft", label: "Drafts" },
      { show: "open", label: "Waiting" },
      { show: "done", label: "Done" },
    ],
  },
  invoices: {
    many: "Invoices",
    one: "Invoice",
    add: "New invoice",
    none: "You have no invoices here yet.",
    tabs: [
      { show: "", label: "All" },
      { show: "draft", label: "Drafts" },
      { show: "unpaid", label: "Unpaid" },
      { show: "late", label: "Late" },
      { show: "paid", label: "Paid" },
    ],
  },
};

const STATES: Record<string, State> = {
  draft: { label: "Draft", tone: "" },
  open: { label: "Waiting", tone: "wait" },
  accepted: { label: "Accepted", tone: "go" },
  declined: { label: "Declined", tone: "" },
  expired: { label: "Expired", tone: "" },
  unpaid: { label: "Unpaid", tone: "wait" },
  part_paid: { label: "Part paid", tone: "wait" },
  late: { label: "Late", tone: "alert" },
  paid: { label: "Paid", tone: "go" },
  credit: { label: "Credit note", tone: "" },
  cancelled: { label: "Cancelled", tone: "" },
};

/** How it stands. A state this page has no word for is left out, never shown raw. */
export const stateOf = (state?: string): State | undefined => (state ? STATES[state] : undefined);

/** A record's address. */
export const hrefOf = (kind: Kind, name?: string, then?: string) =>
  `/handson/${kind}${name ? `/${encodeURIComponent(name)}` : ""}${then ? `/${then}` : ""}`;

/** What the address asks for: the list, a new record, one record, or a change to it. */
export function placeOf(at: string[] | undefined): { page: "list" | "new" | "record" | "edit"; name?: string } | null {
  const [first, second, ...rest] = (at ?? []).map((part) => decodeURIComponent(part));
  if (rest.length) return null;
  if (!first) return { page: "list" };
  if (first === "new" && !second) return { page: "new" };
  if (!second) return { page: "record", name: first };
  return second === "edit" ? { page: "edit", name: first } : null;
}
