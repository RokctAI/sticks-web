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

/**
 * Hands files to the person's own share menu (WhatsApp, mail, anything they
 * have), and nothing leaves before they pick there. A browser that can't
 * share files, as on most computers, downloads them instead. First in
 * Polaris, for a decision and a loan quote; here since a quote or an invoice
 * is sent the same way (Ray 2027-01-01).
 */
export type Shared = "shared" | "downloaded" | "closed" | "press again";

/** Whether this browser shares such files: ask it with an empty one of the same type. Only in a browser, after the page has loaded. */
export function canShareFiles(files: File[]): boolean {
  return typeof navigator !== "undefined" && !!navigator.canShare?.({ files });
}

export function downloadFiles(files: File[]): void {
  for (const file of files) {
    const url = URL.createObjectURL(file);
    const link = Object.assign(document.createElement("a"), { href: url, download: file.name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

/**
 * "closed": the person left the menu without sending. "press again": the
 * files took so long to come that the browser no longer counts the press;
 * keep them, and share them on the next one.
 */
export async function shareFiles(files: File[], words: { title?: string; text?: string } = {}): Promise<Shared> {
  if (!canShareFiles(files)) {
    downloadFiles(files);
    return "downloaded";
  }
  try {
    await navigator.share({ files, ...words });
    return "shared";
  } catch (e) {
    const name = (e as Error)?.name;
    if (name === "AbortError") return "closed";
    if (name === "NotAllowedError") return "press again";
    throw e;
  }
}
