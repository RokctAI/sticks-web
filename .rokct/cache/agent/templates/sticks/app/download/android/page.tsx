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

// usesticks.com/download/android: the Android app, and what the device says about it. The page is components/custom/landing/get-app.tsx.

import { GetApp } from "@/components/custom/landing/get-app";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sticks for Android" };

export default function DownloadAndroidPage() {
  return <GetApp platform="android" />;
}
