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

// The business's own logo or wordmark (Ray 2027-01-01: "Let's businesses add
// logo or wordmark in sticks"): chosen, looked at, then used; changed and taken
// off. The server checks the picture again and says what is wrong with one.

import { useEffect, useRef, useState, useTransition } from "react";

import { tx } from "@/app/lib/i18n/phrases";

import { removeLogo, saveLogo } from "./actions";

/** What goes along in one piece; a bigger picture is made smaller first. */
const MOST = 600_000;
const WIDEST = 4000;

const read = (from: Blob) =>
  new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(from);
  });

const open = (address: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => fail(new Error("no picture"));
    image.src = address;
  });

/** The picture as the server takes it: a PNG or JPEG stays as it is when it fits, every other one becomes a PNG. */
async function fitting(file: File): Promise<string> {
  const address = await read(file);
  const image = await open(address);
  const wide = image.naturalWidth || 300;
  const high = image.naturalHeight || 150;
  if ((file.type === "image/png" || file.type === "image/jpeg") && file.size <= MOST && Math.max(wide, high) <= WIDEST) return address;
  const canvas = document.createElement("canvas");
  for (const side of [1200, 800, 400, 200]) {
    // A drawing has no size of its own, so it may grow; a photo only shrinks.
    const scale = file.type === "image/svg+xml" ? side / Math.max(wide, high) : Math.min(1, side / Math.max(wide, high));
    canvas.width = Math.max(1, Math.round(wide * scale));
    canvas.height = Math.max(1, Math.round(high * scale));
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL("image/png");
    if (png.length * 0.75 <= MOST) return png;
  }
  throw new Error("too big");
}

/** A logo stands on white, as on paper, in the dark look too. */
export const LogoPicture = ({ src }: { src: string }) => (
  <div className="grid place-items-center rounded-2xl border bg-white p-5" style={{ height: 132, borderColor: "var(--line)" }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={src} alt={tx("Your logo")} className="max-h-full max-w-full object-contain" />
  </div>
);

export function Logo({ has }: { has: boolean }) {
  const box = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [off, setOff] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  // A choice made before the page could listen.
  const choose = (file?: File) => {
    if (!file) return;
    setProblem("");
    setOff(false);
    start(async () => {
      try {
        setChosen(await fitting(file));
      } catch {
        setProblem("That picture couldn't be opened. Try another one.");
      }
      if (box.current) box.current.value = "";
    });
  };
  useEffect(() => choose(box.current?.files?.[0]), []); // eslint-disable-line react-hooks/exhaustive-deps
  const act = (what: () => Promise<{ problem?: string }>) => {
    setProblem("");
    start(async () => {
      const out = await what();
      if (out?.problem) setProblem(out.problem);
    });
  };
  return (
    <section className="hub-card work-card work-fields">
      {chosen && <LogoPicture src={chosen} />}
      {chosen && (
        <button type="button" disabled={busy} className={`hub-btn${busy ? " is-busy" : ""}`} onClick={() => act(() => saveLogo(chosen))}>
          {tx("Use this logo")}
        </button>
      )}
      <div className="work-field work-photo">
        <label className={`hub-btn hub-btn-quiet${busy && !chosen ? " is-busy" : ""}`}>
          {tx(has || chosen ? "Choose another picture" : "Choose a picture")}
          <input ref={box} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" disabled={busy} className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />
        </label>
        <small>{tx("A logo, or your name as a picture. A PNG without a background looks best.")}</small>
      </div>
      {off && (
        <div className="work-ask">
          <p>{tx("New quotes, invoices and emails show your business name instead.")}</p>
          <button type="button" disabled={busy} className={`hub-btn${busy ? " is-busy" : ""}`} onClick={() => act(removeLogo)}>
            {tx("Take the logo off")}
          </button>
        </div>
      )}
      {problem && !busy && (
        <p role="alert" className="work-problem">
          {tx(problem)}
        </p>
      )}
      {has && !chosen && (
        <div className="work-quiet">
          <button type="button" disabled={busy} aria-expanded={off} onClick={() => (setProblem(""), setOff(!off))}>
            {tx("Take it off")}
          </button>
        </div>
      )}
      {chosen && (
        <div className="work-quiet">
          <button type="button" disabled={busy} onClick={() => (setProblem(""), setChosen(null))}>
            {tx("Cancel")}
          </button>
        </div>
      )}
    </section>
  );
}
