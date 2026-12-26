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

// Fetches the app screens of usesticks.com while the site is built
// (agent_sdk 1.51.0). Ray, 2026-12-26: "Why don't those pictures not fetch
// during build and keep as files not in memory?", then "Do them all". The
// shell runs it in its npm `prebuild`, after scripts/compose.sh:
//
//   node scripts/sticks-screens-fetch.mjs
//
// It reads marketing/tour/svg of the app's repo over git, one commit for all
// screens, and writes every screen the page shows (SCREEN_RENDERS) to
// public/screens/<step>.svg by the rule of app/screens/[file]/route.ts: the
// vector render as it is, else the review sheet trimmed to its screen. Next
// serves a public file ahead of a route, so the addresses and the pictures
// stay the same, but the running site reads none of them from GitHub and
// keeps none in memory. New screens arrive with the next build.
//
// When the repo can't be read after a few tries the build stops here, and
// the site that is live stays as it is. A single screen the app no longer
// draws isn't a fault: it is named, and the route answers for it as before.
//
//   STICKS_SCREENS_GIT_ORIGIN   where the app's repo is (default https://github.com)

import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public/screens");
const DIR = "marketing/tour/svg";
const TRIES = 4;

// The same rules the page and the route use (Node runs the TypeScript file as it is).
const { SCREEN_RENDERS, STICKS_APP_REPO, trimTourSvg } = await import(
  pathToFileURL(path.join(ROOT, "components/custom/landing/sticks-sources.ts")).href
);
const origin = process.env.STICKS_SCREENS_GIT_ORIGIN?.trim() || "https://github.com";
const pause = Number(process.env.STICKS_SCREENS_RETRY_MS) || 3000;

const run = promisify(execFile);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const git = (...args) => run("git", args, { timeout: 120000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
const text = (file) => readFile(file, "utf8").catch(() => null);

async function checkout(dir) {
  const url = `${origin}/${STICKS_APP_REPO}`;
  let last;
  for (let i = 0; i < TRIES; i++) {
    if (i) await wait(pause * 2 ** (i - 1));
    try {
      await rm(dir, { recursive: true, force: true });
      await git("clone", "-q", "--depth", "1", "--filter=blob:none", "--sparse", "--branch", "main", url, dir);
      await git("-C", dir, "sparse-checkout", "set", DIR);
      return;
    } catch (error) {
      last = String(error?.stderr || error?.message || error).trim().split("\n").at(-1);
    }
  }
  throw new Error(`${url}: ${last}, after ${TRIES} tries`);
}

async function main(repo) {
  await checkout(repo);
  const fresh = `${OUT}.new`;
  await rm(fresh, { recursive: true, force: true });
  await mkdir(fresh, { recursive: true });
  const files = Object.values(SCREEN_RENDERS).map((render) => path.basename(render.light));
  let ready = 0;
  for (const file of files) {
    const step = path.join(repo, DIR, file.replace(/\.svg$/, ""));
    const vector = await text(`${step}.vector.svg`);
    const svg = vector?.includes("<svg") ? vector : trimTourSvg((await text(`${step}.clean.svg`)) ?? "");
    if (!svg) {
      console.warn(`[sticks] the app has no picture of ${file} any more; the page looks for it itself`);
      continue;
    }
    await writeFile(path.join(fresh, file), svg);
    ready += 1;
  }
  if (!ready) throw new Error(`${STICKS_APP_REPO} has none of the ${files.length} screens in ${DIR}`);
  await rm(OUT, { recursive: true, force: true });
  await rename(fresh, OUT);
  console.log(`[sticks] ${ready} of ${files.length} app screens ready as files`);
}

const dir = await mkdtemp(path.join(tmpdir(), "sticks-screens-"));
try {
  await main(path.join(dir, "app"));
} catch (error) {
  await rm(`${OUT}.new`, { recursive: true, force: true });
  console.error(`[sticks] The app screens could not be fetched, so this build stops and the live site stays as it is.\n[sticks] ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
} finally {
  await rm(dir, { recursive: true, force: true });
}
