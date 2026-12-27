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

// What usesticks.com's download pages say (./get-app.tsx): what is on the
// person's screen at each moment, why, and what to do.

export type GetAppPlatform = "android" | "windows";

/** [what the person sees, what to do] in the order they meet it. */
export const GET_APP: Record<GetAppPlatform, { title: string; button: string; before: string; steps: [string, string][] }> = {
  android: {
    title: "Sticks on your phone.",
    button: "Download for Android",
    before: "Sticks isn't in the Play Store yet, so your phone asks a few times if you're sure. This is what it says:",
    steps: [
      ["This file might be harmful", "Your phone says this about every app from outside the Play Store. This one comes from us, Sticks Platforms. Tap Download anyway."],
      ["Your phone isn't allowed to install unknown apps", "It says this when you open the file. Tap Settings, switch on Allow from this source, go back and tap Install."],
      ["Google Play Protect wants to scan the app", "Let it. The scan takes a few seconds."],
    ],
  },
  windows: {
    title: "Sticks on your computer.",
    button: "Download for Windows",
    before: "Windows doesn't know our app yet, so it asks if you're sure. This is what it says:",
    steps: [
      ["This file isn't commonly downloaded", "Your browser may hold the file back. This one comes from us, Sticks Platforms. Choose Keep."],
      ["Windows protected your PC", "It says this when you open the file. Choose More info, then Run anyway."],
    ],
  },
};

/** What to say to somebody who opened the page on another device than it is for; "" when it fits. */
export function otherDevice(platform: GetAppPlatform, userAgent: string): string {
  if (/iphone|ipad|ipod/i.test(userAgent)) return "There is no iPhone app yet. Sticks works on Android phones and Windows computers.";
  const android = /android/i.test(userAgent);
  if (platform === "android") return android ? "" : "This one is for your phone. Open usesticks.com there and tap Get app.";
  return android ? "This one is for your computer. Open usesticks.com there and choose Get the app." : "";
}
