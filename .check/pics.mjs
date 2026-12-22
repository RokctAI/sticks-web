import fs from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(process.env.TOOLS + "/package.json")("playwright");
const OUT = process.env.OUT; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch();
for (const [name, width, height] of [["phone", 390, 844], ["computer", 1440, 900]]) {
  const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: name === "phone" ? 2 : 1, colorScheme: "light", locale: "en-ZA" });
  await c.addInitScript(() => { try { localStorage.setItem("theme", "light"); } catch {} });
  const p = await c.newPage(); await p.goto("http://localhost:3000/funding", { waitUntil: "load" }); await p.waitForTimeout(1200);
  await p.locator("#tenders .fund-more").evaluate((e) => window.scrollTo({ top: scrollY + e.getBoundingClientRect().top - innerHeight * 0.5, behavior: "instant" })); await p.waitForTimeout(500);
  await p.screenshot({ path: `${OUT}/${name}-1-before.png` });
  await p.locator("#tenders .fund-more a").first().click(); await p.waitForFunction(() => document.querySelectorAll("#tenders .fund-card").length === 18); await p.mouse.move(2, 2); await p.waitForTimeout(700);
  await p.screenshot({ path: `${OUT}/${name}-2-new.png` });
  await p.waitForTimeout(7500); await p.screenshot({ path: `${OUT}/${name}-3-gone.png` });
  await c.close();
}
await b.close();
