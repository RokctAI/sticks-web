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

// The hub web panel's Feature switches page names every feature it lists (queue item 273).
// Run: node --import ./nextjs/tests/register.mjs --test nextjs/tests/*.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { FEATURE_KEYS } from "../templates/app/services/control/feature-switches.ts";

const templates = new URL("../templates/app/", import.meta.url);
const page = readFileSync(new URL("handson/control/feature-switches/page.tsx", templates), "utf8");
const words = JSON.parse(readFileSync(new URL("lib/i18n/sdk/control.json", templates), "utf8")).af.__phrases;

test("every feature has its words, in English and Afrikaans", () => {
  for (const key of FEATURE_KEYS) {
    const label = page.match(new RegExp(`^  ${key}: \\{ title: "(.+)", hint: "(.+)" \\},$`, "m"));
    assert.ok(label, key);
    assert.ok(words[label[1]] && words[label[2]], key);
  }
});

test("the page lists only features it has words for, and imports nothing that runs on the server alone", () => {
  assert.match(page, /const features = .*\.filter\(\(key\) => key in LABELS\);/);
  assert.match(page, /import type \{[^}]+\} from "@\/app\/services\/control\/feature-switches";/);
});
