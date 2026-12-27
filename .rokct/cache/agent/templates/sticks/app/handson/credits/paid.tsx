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

// Back from PayFast: asks until the credits are in. PayFast can take a moment
// to tell the platform; the platform adds them by itself too, so whoever
// closes this page loses nothing.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { tx } from "@/app/lib/i18n/phrases";

import { arrived } from "./actions";

const EVERY_MS = 4_000;
const LONG_MS = 60_000;

export function Paid() {
  const router = useRouter();
  const [long, setLong] = useState(false);
  useEffect(() => {
    const from = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    let gone = false;
    const ask = async () => {
      const done = await arrived().catch(() => false);
      if (gone) return;
      if (done) return router.replace("/handson/credits?paid=in", { scroll: false });
      if (Date.now() - from > LONG_MS) setLong(true);
      timer = setTimeout(ask, EVERY_MS);
    };
    void ask();
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [router]);
  return (
    <p role="status" className={long ? "cr-note" : "cr-note shimmer"}>
      {tx(
        long
          ? "PayFast hasn't told us about your payment yet. Your credits come by themselves once it does, so don't pay again."
          : "PayFast is telling us about your payment. This takes a few seconds.",
      )}
    </p>
  );
}
