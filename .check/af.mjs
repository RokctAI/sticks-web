import { createRequire } from "node:module";
const { chromium } = createRequire(process.env.RUNNER_TEMP + "/tools/package.json")("playwright");
const SITE = process.env.SITE ?? "http://localhost:3000";
const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 } });
await c.addCookies([{ name: "rk-lang", value: "af", url: SITE }]);
const p = await c.newPage(); p.on("pageerror", (e) => console.log("AFTER pageerror", e.message));
p.on("request", (r) => { if (/funding(\?|$)/.test(r.url())) { const h = r.headers(); console.log("AFTER request", r.resourceType(), r.url(), h["next-router-prefetch"] ?? "", h["next-router-segment-prefetch"] ?? ""); } });
p.on("response", async (r) => { if (/funding(\?|$)/.test(r.url())) console.log("AFTER response", r.status(), r.url(), r.headers()["x-nextjs-cache"] ?? "", ((await r.text().catch(() => "")).match(/fund-card/g) ?? []).length); });
await p.goto(SITE + "/funding"); await p.waitForTimeout(1500);
for (let i = 0; i < 2; i++) { const a = p.locator("#tenders .fund-more a").first(); console.log("LABEL", await a.textContent(), await a.getAttribute("href")); await a.evaluate((e) => window.scrollTo({ top: scrollY + e.getBoundingClientRect().top - innerHeight * 0.6, behavior: "instant" })); await p.waitForTimeout(1000); console.log("AFTER click"); await a.click(); for (const t of [500, 1500, 3000]) { await p.waitForTimeout(t); console.log("AFTER", t, p.url(), await p.locator("#tenders .fund-card").count()); } }
await b.close();
