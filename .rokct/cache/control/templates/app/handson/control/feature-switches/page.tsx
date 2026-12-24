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

// The hub's feature switches screen (Ray 2026-11-22, layout approved on the
// render; "This theme": the hub's Sticks theme). Turn a tenant feature off
// per plan, or override it for one tenant; each tenant picks the change up
// on its next subscription check. Drawn in the hub theme, which lives in one
// place: agent_sdk components/custom/hub/hub-theme.css (HubTheme).
// Server half: app/actions/handson/control/feature-switches/feature-switches.ts.
// Menu entry: this SDK's manifest, app_type.sticks integrations.

import { useCallback, useEffect, useMemo, useState } from "react";

import { PageHead } from "@/app/handson/home-view";
import { tx } from "@/app/lib/i18n/phrases";
import {
  getFeatureSwitches,
  setPlanFeature,
  setTenantFeature,
} from "@/app/actions/handson/control/feature-switches/feature-switches";
import type {
  FeatureKey,
  FeatureSwitches,
  OverrideValue,
} from "@/app/services/control/feature-switches";

import "@/app/handson/work/work.css";
import "../board.css";

const LABELS: Record<FeatureKey, { title: string; hint: string }> = {
  plugin_building: { title: "Plugin building", hint: "Sticks can draft new plugins" },
  unsupported_service_plugins: { title: "Plugins for unsupported services", hint: "Plugins for services we don't ship" },
  voice_calls: { title: "Voice calls", hint: "Sticks call CRM contacts and answer calls" },
  hands_on: { title: "Hands-on view", hint: "People work on their own when AI is off" },
  operator: { title: "Operator mode", hint: "A Stick can run the company as operator" },
};

type Tab = "plans" | "tenants";

function Switch({ on, label, disabled, onChange }: { on: boolean; label: string; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className="hub-switch"
      disabled={disabled}
      onClick={() => onChange(!on)}
    />
  );
}

/** The last answer: opened again, the page shows it at once while the newest is on its way. */
let kept: FeatureSwitches | null = null;

export default function FeatureSwitchesPage() {
  const [data, setData] = useState<FeatureSwitches | null>(kept);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("plans");
  const [tenant, setTenant] = useState("");

  const load = useCallback(async () => {
    const out = await getFeatureSwitches();
    setData((kept = out.data));
    setError(out.error ?? null);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // A feature the hub gains before it has words above is left out, so the page never stops on a row it can't name.
  // Why fixed (fixed by Claude Duet, 2026-12-22, queue item 273): the hub added "operator" and the page failed to open.
  const features = (data?.features?.length ? data.features : (Object.keys(LABELS) as FeatureKey[])).filter((key) => key in LABELS);
  const planOf = useMemo(() => new Map((data?.plans ?? []).map((p) => [p.name, p])), [data]);

  const savePlan = async (plan: string, key: FeatureKey, on: boolean) => {
    setSaving(`${plan}:${key}`);
    const out = await setPlanFeature(plan, key, on);
    setSaving(null);
    if (!out.success) setError(out.error ?? null);
    await load();
  };

  const saveTenant = async (sub: string, key: FeatureKey, value: OverrideValue) => {
    setSaving(`${sub}:${key}`);
    const out = await setTenantFeature(sub, key, value);
    setSaving(null);
    if (!out.success) setError(out.error ?? null);
    await load();
  };

  const picked = data?.tenants.find((t) => t.name === tenant);
  const pickedOverrides = data?.overrides.find((o) => o.name === tenant)?.overrides ?? {};

  return (
    <div className="board">
      <PageHead
        title={tx("Feature switches")}
        note={<p className="hub-muted">{tx("Reaches each business on its next plan check. One that can't reach the hub keeps its last switches.")}</p>}
      />

      <div className="work-tabs">
        <button type="button" aria-pressed={tab === "plans"} onClick={() => setTab("plans")}>
          {tx("By plan")}
        </button>
        <button type="button" aria-pressed={tab === "tenants"} onClick={() => setTab("tenants")}>
          {tx("For one business")}
        </button>
      </div>

      {error && <p className="hub-error" role="alert">{tx(error)}</p>}
      {!data ? (
        !error && <div className="shimmer board-loading" role="status" aria-busy="true" />
      ) : tab === "plans" ? (
        <section data-tour="feature-switches-plans" className="hub-card board-table">
          <table>
            <thead>
              <tr>
                <th scope="col">{tx("Feature")}</th>
                {data.plans.map((p) => (
                  <th key={p.name} scope="col">{p.plan_name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {features.map((key) => (
                <tr key={key}>
                  <td>
                    <b>{tx(LABELS[key].title)}</b>
                    <small>{tx(LABELS[key].hint)}</small>
                  </td>
                  {data.plans.map((p) => (
                    <td key={p.name}>
                      <small aria-hidden="true">{p.plan_name}</small>
                      <Switch
                        on={p.features[key]}
                        label={`${tx(LABELS[key].title)}, ${p.plan_name}`}
                        disabled={saving !== null}
                        onChange={(v) => savePlan(p.name, key, v)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {data.plans.length === 0 && <p className="hub-muted">{tx("No plans yet.")}</p>}
        </section>
      ) : (
        <section data-tour="feature-switches-tenants">
          <div className="hub-card board-pick">
            <label htmlFor="fs-tenant">{tx("Business")}</label>
            <select id="fs-tenant" className="hub-input" value={tenant} onChange={(e) => setTenant(e.target.value)}>
              <option value="">{tx("Pick a business")}</option>
              {data.tenants.map((t) => (
                <option key={t.name} value={t.name}>
                  {(t.site_name || t.name) + (t.plan ? ` · ${t.plan}` : "")}
                </option>
              ))}
            </select>
            {picked &&
              features.map((key) => {
                const planOn = planOf.get(picked.plan ?? "")?.features[key] ?? true;
                const value = (pickedOverrides[key] ?? "") as OverrideValue;
                return (
                  <div key={key} className="board-pick-row">
                    <span>
                      <b>{tx(LABELS[key].title)}</b>
                      <small>
                        {tx("Plan")}: {planOn ? tx("On") : tx("Off")}
                      </small>
                    </span>
                    <div className="work-tabs" role="radiogroup" aria-label={tx(LABELS[key].title)}>
                      {(["", "On", "Off"] as OverrideValue[]).map((v) => (
                        <button
                          key={v || "plan"}
                          type="button"
                          role="radio"
                          aria-pressed={value === v}
                          aria-checked={value === v}
                          disabled={saving !== null}
                          onClick={() => saveTenant(picked.name, key, v)}
                        >
                          {v ? tx(v) : tx("Follow plan")}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      )}

      {data && (
        <section className="hub-card home-rows" data-tour="feature-switches-overrides">
          <h2>
            {tx("Set for one business")} <span className="hub-muted">{data.overrides.length}</span>
          </h2>
          {data.overrides.length === 0 && <p className="hub-muted board-pick-row">{tx("Every business follows its plan.")}</p>}
          {data.overrides.map((o) =>
            (Object.entries(o.overrides) as [FeatureKey, "On" | "Off"][]).filter(([key]) => key in LABELS).map(([key, v]) => {
              const planOn = planOf.get(o.plan ?? "")?.features[key] ?? true;
              return (
                <div key={`${o.name}:${key}`} className="board-pick-row">
                  <span>
                    <b>{tx(LABELS[key].title)}</b>
                    <small>{[o.site_name || o.name, o.plan].filter(Boolean).join(", ")}</small>
                  </span>
                  <span className="board-set">
                    <b className={v === "On" ? "tone-go tone-text" : "tone-alert tone-text"}>{tx(v)}</b>
                    <small>{tx(planOn ? "The plan says on" : "The plan says off")}</small>
                  </span>
                </div>
              );
            }),
          )}
        </section>
      )}
    </div>
  );
}
