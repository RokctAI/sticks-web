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
// keeps none in memory. New screens arrive with the next build, and the app's
// repo asks for one when its tour has made new pictures (RokctAI/sticks
// .github/workflows/site-pictures.yml).
//
// Only what the newest tour drew is taken (Ray, 2026-12-28: "why didn't it
// fetch new ones"). The folder also keeps pictures of pages the tour no longer
// visits, and a drawing that failed leaves the one of an earlier release:
// - a page that isn't among the tour's screenshots is named and left out;
// - a vector render older than the page's review sheet is passed over for
//   that sheet.
// public/screens/index.json names what was taken, each with a short print of
// the picture. The page puts it behind the address (sticks-sources.ts), so a
// browser that kept the last picture asks for the new one at once.
//
// When the repo can't be read after a few tries the build stops here, and
// the site that is live stays as it is. A single screen the app no longer
// draws isn't a fault: it is named, and the route answers for it as before.
//
//   STICKS_SCREENS_GIT_ORIGIN   where the app's repo is (default https://github.com)

import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public/screens");
const DIR = "marketing/tour/svg";
const SHOTS = "marketing/tour/screenshots";
/** How far back the look for the newest tour goes. */
const COMMITS = 100;
const TRIES = 4;

// The same rules the page and the route use (Node runs the TypeScript file as it is).
const { SCREEN_RENDERS, STICKS_APP_REPO, tourScreenFiles, trimTourSvg } = await import(
  pathToFileURL(path.join(ROOT, "components/custom/landing/sticks-sources.ts")).href
);
const origin = process.env.STICKS_SCREENS_GIT_ORIGIN?.trim() || "https://github.com";
const pause = Number(process.env.STICKS_SCREENS_RETRY_MS) || 3000;

const run = promisify(execFile);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// git may tidy a clone up in the background once a command is done (`git maintenance run --auto --detach`). Then it still
// writes there while the folder is taken away below, and one build in a few stopped on that (28 December 2026).
const NO_TIDYING = ["-c", "maintenance.auto=false", "-c", "gc.auto=0"];
const git = (...args) => run("git", [...NO_TIDYING, ...args], { timeout: 120000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
const text = (file) => readFile(file, "utf8").catch(() => null);

async function checkout(dir) {
  const url = `${origin}/${STICKS_APP_REPO}`;
  let last;
  for (let i = 0; i < TRIES; i++) {
    if (i) await wait(pause * 2 ** (i - 1));
    try {
      await rm(dir, { recursive: true, force: true });
      await git("clone", "-q", "--depth", String(COMMITS), "--filter=blob:none", "--sparse", "--branch", "main", url, dir);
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
  const ask = async (...args) => (await git("-C", repo, ...args)).stdout.trim();
  const last = (format, ...files) => ask("log", "-1", `--format=${format}`, "--", ...files);
  const [tour = "", day = ""] = (await last("%H %cI", SHOTS)).split(" ");
  const visited = tourScreenFiles((await ask("ls-tree", "--name-only", "HEAD", `${SHOTS}/`)).split("\n").map((name) => ({ name: path.basename(name) })));
  const steps = Object.entries(SCREEN_RENDERS).map(([step, render]) => [step, path.basename(render.light)]);
  const screens = {};
  for (const [step, file] of steps) {
    if (!(step in visited)) {
      console.warn(`[sticks] the app's tour no longer visits ${step}; its old picture is left out`);
      continue;
    }
    const from = `${DIR}/${file.replace(/\.svg$/, "")}`;
    const vector = await text(path.join(repo, `${from}.vector.svg`));
    const sheet = trimTourSvg((await text(path.join(repo, `${from}.clean.svg`))) ?? "");
    const old = Number(await last("%ct", `${from}.vector.svg`)) < Number(await last("%ct", `${from}.clean.svg`));
    const drawing = vector?.includes("<svg") && !(old && sheet);
    if (!drawing && !sheet) {
      console.warn(`[sticks] the app has no picture of ${step}; it is left out`);
      continue;
    }
    if (vector && !drawing) console.warn(`[sticks] the newest tour made no drawing of ${step}; its screenshot is used`);
    // A font the drawing doesn't carry falls back to one like the app's, not to the browser's serif.
    const svg = drawing ? vector.replace(/font-family="('[^'"]+')"/g, 'font-family="$1, sans-serif"') : sheet;
    await writeFile(path.join(fresh, file), svg);
    screens[step] = createHash("sha256").update(svg).digest("hex").slice(0, 10);
  }
  const ready = Object.keys(screens).length;
  if (!ready) throw new Error(`${STICKS_APP_REPO} has none of the ${steps.length} screens in ${DIR}`);
  await writeFile(path.join(fresh, "index.json"), `${JSON.stringify({ tour, day, screens }, null, 2)}\n`);
  await rm(OUT, { recursive: true, force: true });
  await rename(fresh, OUT);
  console.log(`[sticks] ${ready} of ${steps.length} app screens ready as files, from the app's tour of ${day} (${tour.slice(0, 8)})`);
  // The app is a version further than its pictures: its tour is still at work, or failed. A later build has them.
  const version = async (at) => JSON.parse(await ask("show", `${at}:version.json`)).version;
  const [now, then] = await Promise.all([version("HEAD"), version(tour)]).catch(() => []);
  if (now !== then) console.warn(`[sticks] these are the pictures of ${then}; the app is at ${now} and its tour has made none of that yet`);
}

const dir = await mkdtemp(path.join(tmpdir(), "sticks-screens-"));
try {
  await main(path.join(dir, "app"));
} catch (error) {
  await rm(`${OUT}.new`, { recursive: true, force: true });
  console.error(`[sticks] The app screens could not be fetched, so this build stops and the live site stays as it is.\n[sticks] ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
} finally {
  // The pictures are in place by now: a temporary folder that won't go is no reason to stop the build.
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch((error) => console.warn(`[sticks] ${dir} is left behind: ${error.message}`));
}
