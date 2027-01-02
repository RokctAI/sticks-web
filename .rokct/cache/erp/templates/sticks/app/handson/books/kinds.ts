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

export interface Payment {
  name: string;
  date: string;
  amount: number;
  how: "bank" | "cash";
}

/** One record, as api.erp.by_hand.get gives it. */
export interface Book extends Brief {
  currency: string;
  steps: Step[];
  email?: string;
  phone?: string;
  /** The customer's own VAT number, for their invoices. A server from before it says nothing of it. */
  vat_number?: string;
  /** A customer's address as it was typed, a line each. A server from before it says nothing of it. */
  address?: string;
  /** Whose address a draft still needs to be a full tax invoice. */
  address_missing?: "own" | "customer" | "both" | null;
  company?: boolean;
  price?: number;
  customer?: string;
  /** Who asked for this quote and is no customer yet (crm_sdk's enquiries). */
  enquiry?: string | null;
  lines?: Line[];
  subtotal?: number;
  vat?: number;
  /** What a draft needs because of the VAT number: "add" or "remove" VAT, or a "number" the owner can still give. */
  vat_change?: "add" | "remove" | "number" | null;
  sent?: { to: string; at: string } | null;
  payments?: Payment[];
  /** What was written down by mistake and this person can take back: the last payment, or the whole invoice. An older server says nothing of it. */
  undo?: { payment: Payment | null; sale: boolean };
  /** The server makes a picture of it too. One from before that says nothing of it. */
  picture?: boolean;
  /** What a customer still owes from before the business came to Sticks. */
  before?: { owed: number; date: string };
  documents?: (Brief & { kind: Kind })[];
}

export interface Listed {
  rows: Brief[];
  more: boolean;
  currency: string;
  can_add: boolean;
  /** The server keeps a customer's address. */
  addresses?: boolean;
}

/** The business itself, as api.erp.by_hand.business gives it. */
export interface Business {
  title: string;
  country: string;
  /** Empty for a business that isn't registered for VAT. */
  vat_number: string;
  /** The percentage a new quote or invoice gets. */
  vat_rate: number;
  /** The day from which the number counts, "" for every day. An older server doesn't know it. */
  vat_from?: string;
  can_change: boolean;
}

/** The bank account that customers pay into, as api.erp.own_bank.get gives it: the number and the branch only to who may change it. */
export interface OwnBank {
  filled_in: boolean;
  can_change: boolean;
  name: string;
  bank: string;
  ending: string;
  country: string;
  number?: string;
  branch?: string;
}

/** The business's own address, as api.erp.own_address.get gives it: a line each, empty without one. */
export interface OwnAddress {
  address: string;
  can_change: boolean;
}

/** The business's own logo or wordmark, as api.erp.own_logo.get gives it: version names the picture and is empty without one. */
export interface OwnLogo {
  version: string;
  can_change: boolean;
  kind?: "png" | "jpeg";
  /** Whether "Powered by Sticks" stands on the pictures of its papers; left out where its plan has no switch for it. */
  line?: boolean;
  /** The picture in base64; left out when it is the one that was asked about. */
  data?: string;
}

/** What the owner types about it. */
export type BankDetails = Record<"name" | "bank" | "number" | "branch", string>;

/** What a business whose plan isn't paid reads where it can't go on (Ray 2026-12-23). */
export const PAY_FIRST = {
  quotes: "You've made your 2 quotes. Pay again to make more.",
  invoices: "Pay again to make invoices.",
  customers: "Pay again to add a customer.",
  products: "Pay again to add a product.",
  toInvoice: "Pay again to turn this quote into an invoice.",
  quote: "Pay again to change or send this quote.",
  invoice: "Pay again to send, download or change this invoice.",
  record: "Pay again to change this.",
};

/** The line over the quotes while the plan isn't paid. */
export const quotesLeftWords = (left: number) =>
  left > 1 ? "You can make 2 quotes until you pay." : left === 1 ? "You can make 1 more quote until you pay." : PAY_FIRST.quotes;

/** Why a step wasn't taken, when the server gave no words of its own. */
export const NOT_DONE = {
  closed: "This wasn't done. You don't have the rights for it, or the business's plan has ended.",
  gone: "It isn't there any more.",
  failed: "This didn't go through. Try again.",
  // The server may have finished after we stopped waiting: a payment written down twice is worse than a look.
  unsure: "We got no answer, so it may have gone through. Open this page again and look before you try once more.",
};

export type Step = "send" | "confirm" | "edit" | "remove" | "invoice" | "decline" | "cancel" | "paid" | "payment_back" | "take_back";

/** The steps of a record with what can be taken back on it, which the server names apart from them. */
export const stepsOf = (b: Pick<Book, "steps" | "undo">): Step[] => [...b.steps, ...(b.undo?.payment ? (["payment_back"] as const) : []), ...(b.undo?.sale ? (["take_back"] as const) : [])];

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
