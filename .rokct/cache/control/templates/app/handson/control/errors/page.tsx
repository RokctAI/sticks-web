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

// Hub error dashboard (Ray 2026-11-22, render approved). Hub only: error rows
// name our files, functions and lines, so tenants never see them. One line per
// bug across all tenants; press one and its steps, request ID and version open
// right under it (Ray 2026-12-23: they opened "at bottom of list").
// Server half: app/actions/handson/control/errors/errors.ts.
// Sidebar entry: the shell's app/handson/layout.tsx controlItems.

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { RiArrowDownSLine } from "@remixicon/react";

import { HubTheme } from "@/components/custom/hub/hub-theme";
import { tx } from "@/app/lib/i18n/phrases";
import { getErrorBoard, markErrorSeen } from "@/app/actions/handson/control/errors/errors";
import type { ErrorBoard, ErrorBug } from "@/app/services/control/errors";

const REFRESH_MS = 60_000;

function ago(when: string): string {
  const t = Date.parse(when.replace(" ", "T"));
  if (Number.isNaN(t)) return when;
  const mins = Math.max(0, Math.round((Date.now() - t) / 60_000));
  if (mins < 60) return tx("{n} min ago").replace("{n}", String(mins));
  const hours = Math.round(mins / 60);
  if (hours < 48) return tx("{n} h ago").replace("{n}", String(hours));
  return tx("{n} days ago").replace("{n}", String(Math.round(hours / 24)));
}

function Tile({ label, value, tone }: { label: string; value: string | number; tone?: string }) {
  return (
    <div className="hub-card p-4">
      <div className="hub-muted text-sm">{label}</div>
      <div className={`mt-1 text-3xl font-semibold tabular-nums ${tone ?? ""}`}>{value}</div>
    </div>
  );
}

function Details({ bug, onSeen }: { bug: ErrorBug; onSeen: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  // A row pressed near the foot of the window: its details come into view. In braces, because newer browsers answer
  // a scroll with a promise, and React would call that as the clean-up when the next row opens.
  useEffect(() => {
    box.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <div ref={box} className="scroll-mb-6 sticky left-0 w-[100cqw] space-y-2 break-words border-t p-5">
      <div>
        {bug.error}
        {bug.request_id && <> · {tx("request")} <code>{bug.request_id}</code></>}
        {bug.reference && <> · {bug.reference[0]} <code>{bug.reference[1]}</code> ({tx("ID only")})</>}
      </div>
      {bug.path && <div>{tx("Path")}: <code>{bug.path}</code></div>}
      {bug.frames.length > 0 && (
        <div>
          {tx("Steps")}: {bug.frames.map((f) => `${f.file} : ${f.function} : ${f.line}`).join(" → ")}
        </div>
      )}
      {!bug.seen && (
        <button type="button" className="hub-tab" aria-selected onClick={onSeen}>
          {tx("Mark seen")}
        </button>
      )}
    </div>
  );
}

/** The last answer: opened again, the page shows it at once while the newest is on its way. */
let kept: ErrorBoard | null = null;

export default function ErrorBoardPage() {
  const [data, setData] = useState<ErrorBoard | null>(kept);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const out = await getErrorBoard();
    setData((kept = out.data));
    setError(out.error ?? null);
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  const seen = async (b: ErrorBug) => {
    const out = await markErrorSeen(b.fingerprint);
    if (!out.success) setError(out.error ?? null);
    await load();
  };

  const tenants =
    data?.tenants_total != null
      ? tx("{a} of {b}").replace("{a}", String(data.tenants_affected)).replace("{b}", String(data.tenants_total))
      : String(data?.tenants_affected ?? 0);

  return (
    <HubTheme className="min-h-full p-6 md:p-10 space-y-6">
      <header className="space-y-2">
        <div className="hub-kicker">{tx("Hub")}</div>
        <h1 className="text-3xl md:text-4xl">{tx("Errors, all tenants")}</h1>
        <p className="hub-muted">
          {tx("Where each error happened, how often and on which version. Secrets and customer data are removed at the source; customers show by ID only.")}
        </p>
      </header>

      {error && <div className="hub-error">{error}</div>}

      {!data ? (
        <div className="space-y-6" role="status" aria-busy="true">
          <div className="shimmer h-24" />
          <div className="shimmer h-80" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Tile label={tx("Errors in the last 24 hours")} value={data.errors_24h} tone="tone-alert tone-text" />
            <Tile label={tx("Different bugs")} value={data.bugs} tone="tone-wait tone-text" />
            <Tile label={tx("Tenants affected")} value={tenants} />
            <Tile label={tx("Tenants down now")} value={data.tenants_down ?? 0} tone={data.tenants_down ? "tone-alert tone-text" : "tone-go tone-text"} />
          </div>

          <div className="hub-card overflow-x-auto [container-type:inline-size]">
            <table className="w-full text-sm">
              <thead>
                <tr className="hub-muted text-left">
                  <th className="p-3">{tx("Where it happened (file : function : line)")}</th>
                  <th className="p-3">{tx("Error")}</th>
                  <th className="p-3">{tx("Tenants")}</th>
                  <th className="p-3">{tx("Times")}</th>
                  <th className="p-3">{tx("Last seen")}</th>
                  <th className="p-3">{tx("Version")}</th>
                  <th className="p-3" />
                </tr>
              </thead>
              <tbody>
                {data.rows.length === 0 && (
                  <tr>
                    <td className="p-3 hub-muted" colSpan={7}>{tx("No errors. All quiet.")}</td>
                  </tr>
                )}
                {data.rows.map((b) => {
                  const isOpen = b.fingerprint === open;
                  return (
                    <Fragment key={b.fingerprint}>
                      <tr className={`cursor-pointer border-t ${isOpen ? "bg-[var(--line)]" : ""}`} onClick={() => setOpen(isOpen ? null : b.fingerprint)}>
                        <td className="p-3">
                          <button type="button" aria-expanded={isOpen} className="flex items-start gap-2 text-left">
                            <RiArrowDownSLine aria-hidden="true" className={`mt-0.5 h-4 w-4 shrink-0 transition-transform ${isOpen ? "" : "-rotate-90"}`} />
                            <code>{b.where.split(":").join(" : ")}</code>
                          </button>
                        </td>
                        <td className="p-3">{b.error.split(":")[0]}</td>
                        <td className="p-3 tabular-nums">{b.tenants}</td>
                        <td className="p-3 tabular-nums">{b.times}</td>
                        <td className="p-3">{ago(b.last_seen)}</td>
                        <td className="p-3">{b.version ?? "?"}{b.commit ? ` (${b.commit.slice(0, 7)})` : ""}</td>
                        <td className="p-3">{b.seen ? <span className="hub-muted">{tx("Seen")}</span> : <span className="hub-error">{tx("New")}</span>}</td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={7} className="p-0">
                            {/* As wide as what is in view, also where the table itself is wider and moves sideways. */}
                            <Details bug={b} onSeen={() => seen(b)} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </HubTheme>
  );
}
