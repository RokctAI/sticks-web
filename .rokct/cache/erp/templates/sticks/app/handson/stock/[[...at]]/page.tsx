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

// /handson/stock: what is left on the shelf; /new to count something else, and one product to count (agent queue item 896).

import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { tx } from "@/app/lib/i18n/phrases";

import { getPanel } from "../../person";
import { WorkDone, WorkHead, WorkLoading, WorkNone, WorkPart, WorkRows, type State } from "../../work/parts";
import { WorkForm, type Box } from "../../work/ask";
import { placeOf } from "../../work/place";
import { ask, REFUSALS } from "../../work/result";
import { dayName } from "../../work/when";
import { count } from "../../bills/actions";

interface At {
  params: Promise<{ at?: string[] }>;
  searchParams: Promise<{ show?: string; done?: string; more?: string }>;
}

interface Product {
  name: string;
  title: string;
  left: number | null;
  want: number;
  unit?: string;
  state: "enough" | "low" | "out";
}
interface Listed {
  rows: Product[];
  counted: string | null;
  can_count: boolean;
  others: { name: string; title: string }[];
}

const HOME = "/handson/stock";
const STATES: Partial<Record<Product["state"], State>> = { low: { label: "Low", tone: "wait" }, out: { label: "Out", tone: "alert" } };
const leftOf = (p: Product) => ((p.left ?? 0) > 0 ? tx("{n} left").replace("{n}", [p.left, p.unit].filter(Boolean).join(" ")) : tx("none"));

async function Shelf() {
  const got = await ask<Listed>("api.erp.stock_count.list", {});
  if (typeof got === "string") return <WorkNone words={REFUSALS[got]} />;
  const [low, enough] = [got.rows.filter((p) => p.state !== "enough"), got.rows.filter((p) => p.state === "enough")];
  const rowOf = (p: Product) => ({ key: p.name, href: `${HOME}/${encodeURIComponent(p.name)}`, title: p.title, note: p.state === "enough" ? "" : tx("You want at least {n}").replace("{n}", String(p.want)), amount: leftOf(p), state: STATES[p.state] });
  return (
    <>
      {got.counted && <p className="work-note">{tx("Counted {day}").replace("{day}", dayName(got.counted))}</p>}
      {!got.rows.length && <WorkNone words="Nothing is counted yet. Count what you keep on the shelf, and you see here when it runs low." />}
      {[{ words: "Running low", some: low }, { words: "Enough", some: enough }].map(({ words, some }) => some.length > 0 && (
        <section key={words} className="contents">
          <WorkPart words={tx(words)} />
          <WorkRows rows={some.map(rowOf)} />
        </section>
      ))}
      {got.can_count && got.others.length > 0 && (
        <>
          <WorkPart words={tx("Not counted yet")} />
          <WorkRows rows={got.others.slice(0, 20).map((o) => ({ key: o.name, href: `${HOME}/${encodeURIComponent(o.name)}`, title: o.title }))} />
        </>
      )}
    </>
  );
}

async function Count({ name }: { name: string | null }) {
  const got = await ask<Listed>("api.erp.stock_count.list", {});
  const back = { href: HOME, label: "Stock count" };
  const p = typeof got === "string" || !name ? undefined : got.rows.find((r) => r.name === name);
  const other = typeof got === "string" || !name ? undefined : got.others.find((r) => r.name === name);
  const why = typeof got === "string" ? got : !got.can_count ? "closed" : name && !p && !other ? "gone" : null;
  const boxes: Box[] = [
    ...(name ? [] : [{ key: "title", label: "What do you count?", needed: true }]),
    { key: "qty", label: "How many are there?", kind: "number", needed: true, half: true },
    { key: "want", label: "Tell me when fewer than", kind: "number", half: true, value: p?.want ? String(p.want) : "" },
  ];
  return (
    <>
      <WorkHead title={p?.title ?? other?.title ?? tx("Count something else")} back={back} state={p && STATES[p.state]} />
      {why ? (
        <WorkNone words={REFUSALS[why]} />
      ) : (
        <>
          {p && <p className="work-note">{tx("The count says {n}. Type what you see on the shelf.").replace("{n}", String(p.left ?? 0))}</p>}
          <WorkForm boxes={boxes} go="Save the count" leave={HOME} action={count.bind(null, name)} />
        </>
      )}
    </>
  );
}

export default async function Page({ params, searchParams }: At) {
  await getPanel(); // signed in, or on to the sign-in page
  const [{ at }, q] = await Promise.all([params, searchParams]);
  const place = placeOf(at);
  if (!place || place.page === "edit") notFound();
  return (
    <div className="work">
      {place.page !== "list" ? (
        <Suspense key={place.name} fallback={<WorkLoading />}>
          <Count name={place.name ?? null} />
        </Suspense>
      ) : (
        <>
          <WorkHead title={tx("Stock count")}>
            <Link href={`${HOME}/new`} className="hub-btn">
              {tx("Count something else")}
            </Link>
          </WorkHead>
          {q.done && <WorkDone words={tx("The count is saved.")} />}
          <Suspense key={q.done} fallback={<WorkLoading list />}>
            <Shelf />
          </Suspense>
        </>
      )}
    </div>
  );
}
