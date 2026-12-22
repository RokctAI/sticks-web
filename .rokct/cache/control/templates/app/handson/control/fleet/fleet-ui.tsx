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

import { cn } from "@/lib/utils";
import type { Health, RevisionSync } from "@/app/lib/fleet/types";

/** Small shared pieces for the fleet board and the docker detail view. */

const HEALTH_STYLE: Record<
  Health,
  { dot: string; text: string; label: string }
> = {
  green: {
    dot: "tone-go tone-dot",
    text: "tone-go tone-text",
    label: "Healthy",
  },
  amber: {
    dot: "tone-wait tone-dot",
    text: "tone-wait tone-text",
    label: "Missed beats",
  },
  red: {
    dot: "tone-alert tone-dot",
    text: "tone-alert tone-text",
    label: "Not beating",
  },
  unknown: {
    dot: "bg-muted-foreground/40",
    text: "text-muted-foreground",
    label: "No beat expected",
  },
};

export function HealthDot({
  health,
  pulse = true,
}: {
  health: Health;
  pulse?: boolean;
}) {
  const s = HEALTH_STYLE[health];
  return (
    <span className="relative inline-flex h-2.5 w-2.5 shrink-0">
      {pulse && health !== "unknown" && (
        <span
          className={cn(
            "absolute inline-flex h-full w-full animate-ping rounded-full opacity-40",
            s.dot,
          )}
        />
      )}
      <span
        className={cn("relative inline-flex h-2.5 w-2.5 rounded-full", s.dot)}
      />
    </span>
  );
}

export function HealthLabel({ health }: { health: Health }) {
  const s = HEALTH_STYLE[health];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-sm font-medium",
        s.text,
      )}
    >
      <HealthDot health={health} />
      {s.label}
    </span>
  );
}

export function healthLabel(h: Health) {
  return HEALTH_STYLE[h].label;
}

const SYNC_STYLE: Record<RevisionSync, string> = {
  in_sync:
    "tone-go tone-pill",
  pending: "bg-muted text-foreground ring-border",
  behind:
    "tone-wait tone-pill",
  none: "bg-muted text-muted-foreground ring-border",
};

const SYNC_LABEL: Record<RevisionSync, string> = {
  in_sync: "in sync",
  pending: "applying",
  behind: "behind",
  none: "no revision",
};

export function RevisionPill({
  desired,
  applied,
  sync,
}: {
  desired?: number;
  applied?: number;
  sync: RevisionSync;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-mono text-sm tabular-nums">
        {applied ?? 0}
        <span className="text-muted-foreground"> / {desired ?? 0}</span>
      </span>
      <span
        className={cn(
          "rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
          SYNC_STYLE[sync],
        )}
      >
        {SYNC_LABEL[sync]}
      </span>
    </span>
  );
}

const STATE_STYLE: Record<string, string> = {
  Running: "text-foreground",
  Provisioning: "text-foreground",
  Failed: "tone-alert tone-text",
  Stopped: "text-muted-foreground",
  Archived: "text-muted-foreground",
  Removed: "text-muted-foreground line-through",
  Draining: "tone-wait tone-text",
  Stopping: "tone-wait tone-text",
  Starting: "text-foreground",
  Restoring: "text-foreground",
};

export function StatePill({ state }: { state: string }) {
  return (
    <span
      className={cn(
        "text-xs font-medium uppercase tracking-wider",
        STATE_STYLE[state] || "text-muted-foreground",
      )}
    >
      {state}
    </span>
  );
}

export function TypeTag({ type }: { type: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2 py-0.5 text-xs font-medium">
      <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
      {type}
    </span>
  );
}

const LIFECYCLE_STYLE: Record<string, string> = {
  Active:
    "tone-go tone-pill",
  Lapsed:
    "tone-wait tone-pill",
  ReadOnly:
    "tone-wait tone-pill",
  ExportWindow: "tone-alert tone-pill",
  Stopped: "bg-muted text-muted-foreground ring-border",
  Archived: "bg-muted text-muted-foreground ring-border",
  Removed: "bg-muted text-muted-foreground ring-border",
};

export function LifecyclePill({ state }: { state?: string | null }) {
  const s = state || "Not set";
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        LIFECYCLE_STYLE[s] || "bg-muted text-muted-foreground ring-border",
      )}
    >
      {s}
    </span>
  );
}

/** While the hub answers: the page's shape in a shimmer (Ray 2026-12-22: "no spinners, shimmers only"). */
export function FleetLoading() {
  return (
    <div className="space-y-8 p-6 md:p-10" aria-busy="true">
      <div className="shimmer h-16 w-2/3 max-w-sm" />
      <div className="shimmer h-40" />
      <div className="shimmer h-56" />
    </div>
  );
}

export function DemoBanner() {
  return (
    <div
      data-tour="fleet-demo"
      className="rounded-lg border border-dashed px-4 py-2.5 text-sm tone-wait tone-note"
    >
      <span className="font-medium">Demo data.</span>{" "}
      These dockers are examples, not the live registry.
    </div>
  );
}

/** Small tag on a docker row whose registry and reported sites disagree. */
export function DriftTag({ count }: { count: number }) {
  return (
    <span
      title="Sites the docker reports that are not in the registry"
      className="rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset tone-wait tone-pill"
    >
      drift{count > 1 ? ` ${count}` : ""}
    </span>
  );
}

/** One line on the outside HTTP probe the hub runs once per red incident. */
export function probeText(d: {
  last_probe_at?: string | null;
  last_probe_status?: string | null;
  last_probe_ok?: boolean;
}): string | null {
  if (!d.last_probe_at) return null;
  return `outside probe ${d.last_probe_ok ? "ok" : "failed"}${
    d.last_probe_status ? ` (${d.last_probe_status})` : ""
  }`;
}

/**
 * Red alert and drift, display only (spec 7.5): nothing automatic acts on
 * either. Same dashed banner as the demo notice, in the alert colour.
 */
export function AlertNotice({
  tone,
  title,
  children,
}: {
  tone: "red" | "amber";
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      data-tour="fleet-alert"
      className={cn(
        "rounded-lg border border-dashed px-4 py-2.5 text-sm",
        tone === "red"
          ? "tone-alert tone-note"
          : "tone-wait tone-note",
      )}
    >
      <span className="font-medium">{title}</span> {children}
    </div>
  );
}

const PILL_STYLE: Record<string, string> = {
  green:
    "tone-go tone-pill",
  busy: "bg-muted text-foreground ring-border",
  amber: "tone-wait tone-pill",
  red: "tone-alert tone-pill",
  muted: "bg-muted text-muted-foreground ring-border",
};

const LINK_TONE: Record<string, string> = {
  active: "green",
  consented: "busy",
  requested: "amber",
  refused: "red",
  revoked: "muted",
};

const MOVE_TONE: Record<string, string> = {
  planned: "amber",
  freezing: "busy",
  copying: "busy",
  verifying: "busy",
  switched: "green",
  done: "green",
  aborted: "muted",
  rolling_back: "amber",
  rolled_back: "red",
};

function Pill({ tone, label }: { tone: string; label: string }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        PILL_STYLE[tone] || PILL_STYLE.muted,
      )}
    >
      {label}
    </span>
  );
}

export function LinkStatePill({ state }: { state: string }) {
  return <Pill tone={LINK_TONE[state] || "muted"} label={state} />;
}

export function MoveStatePill({ state }: { state: string }) {
  return <Pill tone={MOVE_TONE[state] || "muted"} label={state} />;
}
