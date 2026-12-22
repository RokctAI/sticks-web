import fs from "node:fs";
import { createRequire } from "node:module";
const pw = createRequire(process.env.TOOLS + "/package.json")("playwright");
const SITE = "http://localhost:3000", OUT = process.env.OUT; fs.mkdirSync(OUT, { recursive: true });
const lines = []; let bad = 0;
const ok = (c, what, extra = "") => { if (!c) bad++; lines.push(`${c ? "ok  " : "FAIL"} ${what} ${extra}`); console.log(lines.at(-1)); };
const FEW = 40; // px a card may move and still count as staying
const cardTop = (p, kind, i) => p.locator(`#${kind} .fund-card`).nth(i).evaluate((e) => Math.round(e.getBoundingClientRect().top));
const slugs = (p, kind) => p.locator(`#${kind} .fund-card a.fund-about`).evaluateAll((a) => a.map((x) => x.getAttribute("href")));
const settle = async (p, kind, n) => { await p.waitForFunction(([k, m]) => document.querySelectorAll(`#${k} .fund-card`).length === m, [kind, n], { timeout: 20000 }); await p.waitForTimeout(1200); };
for (const engine of (process.env.ENGINES || "chromium,webkit").split(",")) {
  const browser = await pw[engine].launch();
  for (const [size, width, height] of [["phone", 390, 844], ["desktop", 1440, 900]]) for (const mode of ["normal", "slow", "no script", "data call fails"]) for (const kind of ["tenders", "grants", "equity"]) {
    const name = `${engine} ${size} ${mode} ${kind}`;
    const ctx = await browser.newContext({ viewport: { width, height }, locale: "en-ZA", javaScriptEnabled: mode !== "no script" });
    const p = await ctx.newPage();
    try {
      if (mode === "slow") await p.route(/_rsc=/, async (r) => { await new Promise((d) => setTimeout(d, 1500)); await r.continue(); });
      if (mode === "data call fails") await p.route(/_rsc=/, (r) => r.abort());
      await p.goto(SITE + "/funding", { waitUntil: "load" }); await p.waitForTimeout(mode === "no script" ? 200 : 1500);
      for (const n of [6, 18]) {
        const more = p.locator(`#${kind} .fund-more a`).first();
        await more.evaluate((e) => window.scrollTo({ top: scrollY + e.getBoundingClientRect().top - innerHeight * 0.6, behavior: "instant" })); await p.waitForTimeout(500);
        const was = await cardTop(p, kind, n - 1), old = await slugs(p, kind), y = await p.evaluate(() => scrollY);
        await p.evaluate(() => { window.__same = 1; }).catch(() => {});
        await more.click(); await settle(p, kind, n + 12);
        const now = await cardTop(p, kind, n - 1), all = await slugs(p, kind), y2 = await p.evaluate(() => scrollY);
        const same = await p.evaluate(() => window.__same === 1);
        ok(Math.abs(now - was) <= FEW, `${name} tap ${n === 6 ? 1 : 2}: stays`, `last old card ${was} -> ${now}, page ${y} -> ${y2}, ${same ? "in place" : "full load"}, ${p.url().split("3000")[1]}`);
        ok(old.every((s, i) => s === all[i]) && all.length === n + 12, `${name} tap ${n === 6 ? 1 : 2}: old cards keep their order`);
      }
    } catch (e) { ok(false, `${name}: threw`, e.message.split("\n")[0]); }
    await ctx.close();
  }
  await browser.close();
}
lines.push(bad ? `RESULT ${bad} failed` : "RESULT all passed"); console.log(lines.at(-1)); fs.writeFileSync(`${OUT}/checks.txt`, lines.join("\n") + "\n"); process.exit(bad ? 1 : 0);
