// Presses "Show more" and "Show less" on /funding in a real browser and checks
// that the page stays where the person pressed (Ray 2026-12-22: "if they come
// below why it takes me to top of the list?"). Run against a built site by
// .github/workflows/funding-check.yml:
//
//   SITE=http://localhost:3000 TOOLS=<folder with playwright> node scripts/check-funding.mjs
//
// ENGINES picks the browsers (chromium by default), OUT keeps checks.txt.
import fs from "node:fs";
import { createRequire } from "node:module";

const playwright = createRequire(`${process.env.TOOLS}/package.json`)(
  "playwright",
);
const SITE = process.env.SITE ?? "http://localhost:3000";
const LISTS = ["tenders", "grants", "equity"];
const SIZES = [
  ["phone", 390, 844],
  ["desktop", 1440, 900],
];
const FIRST = 6;
const STEP = 12;

const lines = [];
let bad = 0;
function ok(good, what, extra = "") {
  if (!good) bad++;
  lines.push(`${good ? "ok  " : "FAIL"} ${what}${extra ? ` (${extra})` : ""}`);
  console.log(lines.at(-1));
}

const cards = (p, list) => p.locator(`#${list} .fund-card`);
const top = (loc) =>
  loc.evaluate((e) => Math.round(e.getBoundingClientRect().top));
const names = (p, list) =>
  cards(p, list)
    .locator(".fund-about")
    .evaluateAll((a) => a.map((x) => x.getAttribute("href")));
const address = (p) => p.url().replace(SITE, "");
const buttons = (p, list) => p.locator(`#${list} .fund-more a`);
const more = (p, list) =>
  buttons(p, list)
    .filter({ hasNotText: /less|minder/i })
    .first();
const less = (p, list) =>
  buttons(p, list)
    .filter({ hasText: /less|minder/i })
    .first();

/** Waits until the list has this many cards and the page has come to rest. */
async function rest(p, list, count) {
  await p.waitForFunction(
    ([l, n]) => document.querySelectorAll(`#${l} .fund-card`).length === n,
    [list, count],
    { timeout: 20000 },
  );
  await p.waitForTimeout(700);
}

/** Brings the list's buttons to 60% of the window, where a thumb is. */
async function bring(p, list) {
  await p
    .locator(`#${list} .fund-more`)
    .evaluate((e) =>
      window.scrollTo({
        top: scrollY + e.getBoundingClientRect().top - innerHeight * 0.6,
        behavior: "instant",
      }),
    );
  await p.waitForTimeout(400);
}

/** Watches a card frame by frame: how far it ever strays while the new cards arrive. */
const watch = (p, list, card) =>
  p.evaluate(
    ([l, i]) => {
      const at = () =>
        document
          .querySelectorAll(`#${l} .fund-card`)
          [i]?.getBoundingClientRect().top ?? null;
      const from = at();
      window.strayed = 0;
      const turn = (window.turn ?? 0) + 1;
      window.turn = turn;
      const look = () => {
        if (window.turn !== turn) return;
        const now = at();
        if (now !== null)
          window.strayed = Math.max(window.strayed, Math.abs(now - from));
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    },
    [list, card],
  );

/** The "New" line: where it stands in the list, its word, how strongly it shows. */
const newLines = (p, list) =>
  p.locator(`#${list} .fund-new`).evaluateAll((all) =>
    all.map((e) => ({
      before: [...e.parentElement.querySelectorAll(".fund-card")].filter(
        (c) => e.compareDocumentPosition(c) & 2,
      ).length,
      wide:
        Math.abs(
          e.getBoundingClientRect().width -
            e.parentElement.getBoundingClientRect().width,
        ) < 1,
      word: e.textContent,
      shows: Number(getComputedStyle(e).opacity),
    })),
  );
const tops = (p, list) =>
  cards(p, list).evaluateAll((all) =>
    all
      .map((e) =>
        Math.round(
          e.getBoundingClientRect().top +
            e.getBoundingClientRect().left * 10000,
        ),
      )
      .join(),
  );

async function open(
  browser,
  { width, height, mode = "normal", lang = "en", path = "/funding" },
) {
  const context = await browser.newContext({
    viewport: { width, height },
    locale: "en-ZA",
    javaScriptEnabled: mode !== "no script",
  });
  if (lang !== "en")
    await context.addCookies([{ name: "rk-lang", value: lang, url: SITE }]);
  const p = await context.newPage();
  p.wrong = [];
  p.on("pageerror", (e) => p.wrong.push(e.message));
  if (mode === "slow")
    await p.route(/_rsc=/, async (r) => {
      await new Promise((done) => setTimeout(done, 1500));
      await r.continue().catch(() => {});
    });
  if (mode === "data call fails") await p.route(/_rsc=/, (r) => r.abort());
  await p.goto(SITE + path, { waitUntil: "load" });
  await p.waitForTimeout(mode === "no script" ? 200 : 1200);
  return p;
}

async function showMore(p, name, list, mode, have) {
  await bring(p, list);
  const last = cards(p, list).nth(have - 1);
  const [was, old] = [await top(last), await names(p, list)];
  if (mode === "normal" || mode === "slow") await watch(p, list, have - 1);
  await more(p, list).click({ noWaitAfter: true });
  if (mode === "slow" && have === FIRST) {
    const mark = await p
      .locator(`#${list} .fund-wait`)
      .waitFor({ timeout: 1200 })
      .then(
        () => true,
        () => false,
      );
    ok(mark, `${name}: shimmers while it waits`);
  }
  await rest(p, list, have + STEP);
  const [now, all] = [await top(last), await names(p, list)];
  const tap = `${name}, ${have} to ${have + STEP}`;
  if (mode === "no script") {
    const [first, height] = [
      await top(cards(p, list).nth(have)),
      p.viewportSize().height,
    ];
    ok(
      now > -60 && now < height && first > 0 && first < height,
      `${tap}: lands where the new cards start`,
      `last old card at ${now}, first new one at ${first}`,
    );
  } else {
    const strayed = await p.evaluate(() => window.strayed ?? null);
    ok(
      Math.abs(now - was) <= 2,
      `${tap}: the last old card stays`,
      `${was} to ${now}`,
    );
    if (mode !== "data call fails")
      ok(
        strayed !== null && strayed <= 2,
        `${tap}: nothing jumps on the way`,
        `strayed ${strayed}`,
      );
    ok(
      address(p).endsWith(`#${list}`) &&
        address(p).includes(`${list}=${have + STEP}`),
      `${tap}: an address to share`,
      address(p),
    );
  }
  if (mode === "no script")
    ok(
      (await newLines(p, list)).length === 0,
      `${tap}: no "New" line without a script`,
    );
  else {
    const seen = await newLines(p, list);
    const line = seen.at(-1);
    ok(
      line?.before === have &&
        line.wide &&
        line.shows === 1 &&
        seen.slice(0, -1).every((l) => l.shows < 1),
      `${tap}: "New" stands where the new cards start`,
      JSON.stringify(seen),
    );
    ok(
      (await top(cards(p, list).nth(have))) >
        (await top(p.locator(`#${list} .fund-new`).last())),
      `${tap}: the new cards start on a row of their own`,
    );
  }
  ok(
    all.length === have + STEP && old.every((n, i) => n === all[i]),
    `${tap}: the old cards keep their order, the new ones follow`,
  );
}

async function showLess(p, name, list, mode) {
  await bring(p, list);
  const row = p.locator(`#${list} .fund-more`);
  const was = await top(row);
  await less(p, list).click();
  await rest(p, list, FIRST);
  const now = await top(row);
  const height = p.viewportSize().height;
  const [section, end] = await p
    .locator(`#${list}`)
    .evaluate((e) => [
      e.getBoundingClientRect().top,
      e.getBoundingClientRect().bottom,
    ]);
  if (mode === "no script")
    ok(
      section > -5 && section < height,
      `${name}: Show less opens at the list`,
      `${Math.round(section)}`,
    );
  else {
    const bottom = await p.evaluate(
      () =>
        Math.ceil(scrollY + innerHeight) >=
        document.documentElement.scrollHeight - 1,
    );
    ok(
      Math.abs(now - was) <= 2 || (bottom && now > 0 && now < height),
      `${name}: Show less stays by the buttons`,
      `${was} to ${now}`,
    );
  }
  ok(section < height && end > 0, `${name}: Show less stays in the same list`);
}

const jobs = (browser, engine) => [
  ...SIZES.flatMap(([size, width, height]) =>
    ["normal", "slow", "no script", "data call fails"].flatMap((mode) =>
      LISTS.map((list) => async () => {
        const name = `${engine} ${size}, ${mode}, ${list}`;
        const p = await open(browser, { width, height, mode });
        try {
          for (const have of [FIRST, FIRST + STEP])
            await showMore(p, name, list, mode, have);
          await showLess(p, name, list, mode);
          ok(
            p.wrong.length === 0,
            `${name}: no errors on the page`,
            p.wrong.join("; "),
          );
        } catch (e) {
          ok(false, `${name}: stopped`, e.message.split("\n")[0]);
        }
        await p.context().close();
      }),
    ),
  ),
  ...SIZES.map(([size, width, height]) => async () => {
    const name = `${engine} ${size}`;
    let p;
    try {
      // The filters and their chips.
      p = await open(browser, { width, height });
      await p.locator("label[for=fund-f-tenders]").click();
      await p.locator("select[name=tenders_place]").selectOption({ index: 1 });
      await p.locator("#tenders .fund-filter button").click();
      await p.locator("#tenders .fund-pick").waitFor();
      await p.waitForTimeout(700);
      await showMore(p, `${name}, filtered`, "tenders", "normal", FIRST);
      ok(
        (await p.locator("#tenders .fund-pick").count()) === 1 &&
          address(p).includes("tenders_place="),
        `${name}, filtered: the chip and its filter stay`,
        address(p),
      );
      await showLess(p, `${name}, filtered`, "tenders", "normal");
      ok(
        (await p.locator("#tenders .fund-pick").count()) === 1,
        `${name}, filtered: Show less keeps the filter`,
      );
      await p.context().close();
      // The Back button.
      p = await open(browser, { width, height });
      await showMore(p, `${name}, then Back`, "grants", "normal", FIRST);
      await p.goBack();
      await rest(p, "grants", FIRST);
      const row = await top(p.locator("#grants .fund-more"));
      ok(
        row > 0 && row < height,
        `${name}: Back shows the first six where you were`,
        `buttons at ${row}, ${address(p)}`,
      );
      await p.goForward();
      await rest(p, "grants", FIRST + STEP);
      ok(true, `${name}: Forward shows all eighteen again`, address(p));
      // Two lists open at once.
      await showMore(p, `${name}, grants open too`, "tenders", "normal", FIRST);
      ok(
        (await cards(p, "grants").count()) === FIRST + STEP,
        `${name}: the other list stays open`,
      );
      await p.context().close();
      // Afrikaans.
      p = await open(browser, { width, height, lang: "af" });
      await showMore(p, `${name}, Afrikaans`, "tenders", "normal", FIRST);
      ok(
        (await newLines(p, "tenders"))[0]?.word === "Nuut",
        `${name}, Afrikaans: the line says Nuut`,
      );
      const places = await tops(p, "tenders");
      await p.waitForTimeout(7600);
      ok(
        (await newLines(p, "tenders"))[0]?.shows === 0,
        `${name}: the line fades`,
      );
      ok(
        places === (await tops(p, "tenders")),
        `${name}: no card moves when the line goes`,
      );
      await showLess(p, `${name}, Afrikaans`, "tenders", "normal");
      ok(
        (await newLines(p, "tenders")).length === 0,
        `${name}: Show less takes the line's row away`,
      );
      await p.context().close();
      // A shared address opens at its list, as before.
      p = await open(browser, {
        width,
        height,
        path: "/funding?grants=18#grants",
      });
      const at = await top(p.locator("#grants"));
      ok(
        Math.abs(at) < 130,
        `${name}: a shared address opens at its list`,
        `${at}`,
      );
      ok(
        (await newLines(p, "grants")).length === 0,
        `${name}: a shared address shows no "New" line`,
      );
      await p.context().close();
      // The keyboard goes on at the first new card.
      p = await open(browser, { width, height });
      await bring(p, "equity");
      await more(p, "equity").focus();
      await p.keyboard.press("Enter");
      await rest(p, "equity", FIRST + STEP);
      const on = await p.evaluate(() =>
        document.activeElement?.getAttribute("href"),
      );
      ok(
        on === (await names(p, "equity"))[FIRST],
        `${name}: the keyboard goes on at the first new card`,
        String(on),
      );
    } catch (e) {
      const seen = await p
        ?.evaluate(
          () =>
            `${location.href} ${[...document.querySelectorAll(".fund-more a")].map((a) => a.textContent).join(" / ")} cards ${document.querySelectorAll("#tenders .fund-card").length}`,
        )
        .catch(() => "no page");
      ok(false, `${name}: stopped`, `${e.message.split("\n")[0]} ${seen}`);
    }
    await p?.context().close();
  }),
];

for (const engine of (process.env.ENGINES ?? "chromium").split(",")) {
  const browser = await playwright[engine].launch();
  const left = jobs(browser, engine);
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (left.length) await left.shift()();
    }),
  );
  await browser.close();
}
lines.push(
  bad
    ? `RESULT ${bad} of ${lines.length} failed`
    : `RESULT all ${lines.length} passed`,
);
console.log(lines.at(-1));
if (process.env.OUT) {
  fs.mkdirSync(process.env.OUT, { recursive: true });
  fs.writeFileSync(`${process.env.OUT}/checks.txt`, `${lines.join("\n")}\n`);
}
process.exit(bad ? 1 : 0);
