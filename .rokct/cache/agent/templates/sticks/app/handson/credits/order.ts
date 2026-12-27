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
// The pack that is being paid for, kept in the browser while PayFast has the
// person: which one, and the order to ask for when they are back. A cookie that
// no script can read; it opens nothing by itself, because the Sticks server
// gives an order's credits to the business that ordered them and to no other.

import "server-only";

import { cookies } from "next/headers";

const NAME = "sticks_pack";
const A_DAY = 86_400;

export interface PackOrder {
  product: string;
  order: string;
}

export async function keepOrder({ product, order }: PackOrder) {
  (await cookies()).set(NAME, JSON.stringify([product, order]), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: A_DAY });
}

export async function keptOrder(): Promise<PackOrder | null> {
  try {
    const [product, order] = JSON.parse((await cookies()).get(NAME)?.value ?? "[]");
    return product && order ? { product: String(product), order: String(order) } : null;
  } catch {
    return null;
  }
}

export async function dropOrder() {
  (await cookies()).delete(NAME);
}
