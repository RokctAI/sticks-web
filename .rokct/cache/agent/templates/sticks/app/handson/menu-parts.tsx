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

// The menu's parts, each under a name that folds it: the person's Sticks, by
// business, as in the Sticks app's left pane (sticks_workspace.dart _TeamPane),
// then the pages. What was folded stays folded (./panes.ts).

import type { ReactNode } from "react";
import { RiArrowDownSLine } from "@remixicon/react";

import { tx } from "@/app/lib/i18n/phrases";

import { stickHref } from "./menu";
import type { PaneHold } from "./pane-parts";
import { PanelLink, useArrived } from "./panel-look";
import type { StickState } from "./team";

export interface MenuStick {
  id: string;
  name: string;
  role: string;
  state: StickState;
  unread: boolean;
  /** Its head, drawn on the server. */
  face: ReactNode;
}

export interface MenuSpace {
  id: string;
  name: string;
  sticks: MenuStick[];
}

export function MenuPart({ id, label, folded, more, hold, children }: { id: string; label: string; /** How it stands until somebody presses it. */ folded?: boolean; /** What is said beside a folded name. */ more?: ReactNode; hold: PaneHold; children: ReactNode }) {
  const shut = hold.panes.folds[id] ?? !!folded;
  return (
    <section className="menu-part">
      <button type="button" aria-expanded={!shut} onClick={() => hold.change({ folds: { ...hold.panes.folds, [id]: !shut } })}>
        <span>{label}</span>
        {shut && more}
        <RiArrowDownSLine aria-hidden="true" />
      </button>
      {!shut && children}
    </section>
  );
}

const SAYS: Partial<Record<StickState, string>> = { working: "Working", waiting: "Waiting on you" };

function Dot({ stick }: { stick: MenuStick }) {
  const says = SAYS[stick.state];
  if (stick.unread && stick.state !== "waiting") return <i className="stick-unread" role="img" aria-label={tx("New message")} />;
  return says ? <i className={`menu-dot is-${stick.state}`} role="img" aria-label={tx(says)} /> : null;
}

/** Every business of this person with its Sticks: the first one open, the others folded until they are wanted. */
export function MenuSticks({ spaces, at, hold }: { spaces: Promise<MenuSpace[]>; at: string | null; hold: PaneHold }) {
  const all = useArrived(spaces);
  if (!all)
    return (
      <div className="menu-loading" aria-hidden="true">
        <i className="shimmer" />
        <i className="shimmer" />
        <i className="shimmer" />
      </div>
    );
  return all.map((space, i) => {
    const waits = space.sticks.find((s) => s.state === "waiting");
    return (
      <MenuPart key={space.id} id={`space ${space.id}`} label={space.name} folded={i > 0} more={waits && <Dot stick={waits} />} hold={hold}>
        {space.sticks.map((s) => (
          <PanelLink key={s.id} href={stickHref(s.id)} title={s.role} aria-current={at === s.id ? "true" : undefined}>
            {s.face}
            <span>{s.name}</span>
            <Dot stick={s} />
          </PanelLink>
        ))}
      </MenuPart>
    );
  });
}
