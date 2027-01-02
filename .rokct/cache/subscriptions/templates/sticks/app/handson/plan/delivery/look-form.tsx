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

// How a business's own apps look, drawn as they would stand on a phone while it
// is being chosen. The server checks it all again and says what is wrong.

import { useState, useTransition } from "react";

import { tx } from "@/app/lib/i18n/phrases";

import { saveLook } from "./actions";
import type { Look } from "./delivery";

const isColour = (code: string) => /^#[0-9a-f]{6}$/i.test(code);

/** Black or white, whichever reads better on a colour (the same sum as the server's). */
function textOn(colour: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16) / 255).map((p) => (p <= 0.03928 ? p / 12.92 : ((p + 0.055) / 1.055) ** 2.4));
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
  return 1.05 / light >= light / 0.05 ? "#FFFFFF" : "#000000";
}

export function LookForm({ look, logo }: { look: Look; logo: string | null }) {
  const [name, setName] = useState(look.name);
  const [line, setLine] = useState(look.line);
  const [colour, setColour] = useState(look.colour);
  const [icon, setIcon] = useState(look.icon);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const shown = isColour(colour) ? colour : look.colour;
  const picture = icon === "logo" ? logo : null;
  const letter = (name.match(/[\p{L}\p{N}]/u)?.[0] ?? "").toUpperCase();
  return (
    <form
      className="hub-card work-card work-fields plan-look"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => setProblem((await saveLook({ name, line, colour, icon }))?.problem ?? ""));
      }}
    >
      <h2>{tx("Your apps")}</h2>
      <ul className="plan-apps" aria-label={tx("For your customers, your shops and your drivers.")}>
        {look.apps.map(({ app, more }) => (
          <li key={app}>
            <span aria-hidden="true" className={picture ? "plan-app is-logo" : "plan-app"} style={picture ? undefined : { background: shown, color: textOn(shown) }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {picture ? <img src={picture} alt="" /> : letter}
            </span>
            <b>{name.trim() + more}</b>
          </li>
        ))}
      </ul>
      <p className="hub-muted">{tx("For your customers, your shops and your drivers.")}</p>
      <div className="work-field">
        <label htmlFor="app-name">{tx("Name")}</label>
        <input id="app-name" className="hub-input" required maxLength={look.longest_name} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="work-field">
        <label htmlFor="app-line">{tx("A line under the name")}</label>
        <input id="app-line" className="hub-input" maxLength={look.longest_line} value={line} onChange={(e) => setLine(e.target.value)} />
        <small>{tx("You can leave this empty.")}</small>
      </div>
      <fieldset className="work-field">
        <legend>{tx("Colour")}</legend>
        <div className="plan-colours">
          {look.colours.map((c) => (
            <label key={c.colour}>
              <input type="radio" name="colour" value={c.colour} checked={colour.toUpperCase() === c.colour} aria-label={c.colour} onChange={() => setColour(c.colour)} />
              <span style={{ background: c.colour }} />
            </label>
          ))}
        </div>
        <input aria-label={tx("The colour's code")} className="hub-input plan-code" maxLength={7} value={colour} onChange={(e) => setColour(e.target.value)} />
        <small>{tx("Pick one, or type the code of your own, such as #1565C0.")}</small>
      </fieldset>
      <fieldset className="work-field">
        <legend>{tx("Icon")}</legend>
        {logo ? (
          <div className="work-choice">
            {(["logo", "letter"] as const).map((i) => (
              <label key={i}>
                <input type="radio" name="icon" value={i} checked={icon === i} onChange={() => setIcon(i)} />
                <span>{tx(i === "logo" ? "Your logo" : "First letter")}</span>
              </label>
            ))}
          </div>
        ) : (
          <small>{tx("Add your logo under Your business to use it here.")}</small>
        )}
      </fieldset>
      <p className="hub-muted">{tx("Use only a name and a logo that are yours.")}</p>
      <div className="work-save">
        <button type="submit" disabled={busy || !name.trim()} className={`hub-btn${busy ? " is-busy" : ""}`}>
          {tx("Save")}
        </button>
        {problem && !busy && (
          <p role="alert" className="work-problem">
            {tx(problem)}
          </p>
        )}
      </div>
      <p className="hub-muted">{tx("Sticks Platforms makes the apps and releases them. Saving keeps your choices ready for that and makes no app by itself.")}</p>
    </form>
  );
}
