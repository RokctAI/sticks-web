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

// A box to type in that offers what the business has already: its customers,
// its products. It starts with the ones the page came with and asks the
// server for more as somebody types.

import { useEffect, useId, useRef, useState } from "react";

import { tx } from "@/app/lib/i18n/phrases";

import { cash } from "../work/amounts";
import { find } from "./actions";

export interface Choice {
  name: string;
  title: string;
  price?: number;
}

export function Pick({ kind, choices, value, onType, onPick, label, currency, addNew, placeholder }: {
  kind: "customers" | "products";
  choices: Choice[];
  value: string;
  onType: (text: string) => void;
  onPick: (choice: Choice) => void;
  label: string;
  currency: string;
  /** Offers to add what was typed, when nothing here has that name. */
  addNew?: (title: string) => void;
  placeholder?: string;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const [found, setFound] = useState<Choice[] | null>(null);
  const typed = value.trim().toLowerCase();
  useEffect(() => {
    if (!open || !typed) return setFound(null);
    let last = true;
    const wait = setTimeout(async () => {
      const rows = await find(kind, typed);
      if (last) setFound(rows);
    }, 250);
    return () => {
      last = false;
      clearTimeout(wait);
    };
  }, [open, typed, kind]);
  const fits = (found ?? choices).filter((c) => c.title.toLowerCase().includes(typed)).slice(0, 7);
  const isNew = addNew && typed && !fits.some((c) => c.title.toLowerCase() === typed);
  const count = fits.length + (isNew ? 1 : 0);
  const take = (i: number) => {
    setOpen(false);
    setAt(-1);
    if (i < fits.length) onPick(fits[i]);
    else addNew?.(value.trim());
  };
  return (
    <div ref={box} className="work-pick" onBlur={(e) => !box.current?.contains(e.relatedTarget) && setOpen(false)}>
      <input
        className="hub-input"
        role="combobox"
        aria-label={label}
        aria-expanded={open && count > 0}
        aria-controls={id}
        aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined}
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        maxLength={140}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onType(e.target.value);
          setOpen(true);
          setAt(-1);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            setAt(count ? (at + (e.key === "ArrowDown" ? 1 : at < 0 ? 0 : -1) + count) % count : -1);
          } else if (e.key === "Enter" && open && at >= 0) {
            e.preventDefault();
            take(at);
          } else if (e.key === "Escape") setOpen(false);
        }}
      />
      {open && count > 0 && (
        <ul id={id} role="listbox" aria-label={label}>
          {fits.map((c, i) => (
            <li key={c.name} id={`${id}-${i}`} role="option" aria-selected={i === at}>
              <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => take(i)}>
                <span>{c.title}</span>
                {c.price != null && <span className="hub-muted">{cash(c.price, currency)}</span>}
              </button>
            </li>
          ))}
          {isNew && (
            <li id={`${id}-${fits.length}`} role="option" aria-selected={at === fits.length}>
              <button type="button" tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => take(fits.length)}>
                <b>{tx("Add {name} as a new customer").replace("{name}", value.trim())}</b>
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
