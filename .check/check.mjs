import fs from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(process.env.TOOLS + "/package.json")("playwright");
const SITE = "http://localhost:3000", OUT = process.env.OUT; fs.mkdirSync(OUT, { recursive: true });
const lines = []; let bad = 0;
const ok = (c, what, extra = "") => { if (!c) bad++; lines.push(`${c ? "ok  " : "FAIL"} ${what} ${extra}`); console.log(lines.at(-1)); };
const browser = await chromium.launch();
async function tab({ lang = "en", width = 390, height = 844 } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: "light", locale: "en-ZA" });
  await ctx.addCookies([{ name: "rk-lang", value: lang, url: SITE }]);
  await ctx.addInitScript(() => { try { localStorage.setItem("theme", "light"); } catch {} });
  const page = await ctx.newPage(); page.errors = []; page.on("pageerror", (e) => page.errors.push(e.message)); return page; }
const text = (p) => p.locator(".sx-auth-main, main").first().innerText().then((x) => x.replace(/\s*\n+\s*/g, " | "));
const shot = async (p, n) => { await p.evaluate(() => document.activeElement?.blur()); await p.waitForTimeout(700); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/${n}.png` }); };
const fits = async (p, n) => { for (const width of [320, 360, 390, 768, 1024, 1440]) { await p.setViewportSize({ width, height: 844 }); await p.waitForTimeout(120); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(o <= 0, `${n} fits at ${width}`, String(o)); } await p.setViewportSize({ width: 390, height: 844 }); };
const seen = (p, w) => p.getByText(w).first().waitFor({ timeout: 15000 }).then(() => true, () => false);
async function whole(lang) {
  const W = lang === "en" ? { link: "Forgot password?", h1: "Choose a new password.", send: "Send me a code", h2: "Check your email.", bad: "That code didn't work.", save: "Save new password", h3: "Your new password is saved.", go: "Sign in", again: "Send a new code", newest: "We've sent a new code.", other: "Use another email" }
    : { link: "Wagwoord vergeet?", h1: "Kies 'n nuwe wagwoord.", send: "Stuur vir my 'n kode", h2: "Kyk in jou e-pos.", bad: "Daardie kode het nie gewerk nie.", save: "Stoor nuwe wagwoord", h3: "Jou nuwe wagwoord is gestoor.", go: "Meld aan", again: "Stuur 'n nuwe kode", newest: "Ons het 'n nuwe kode gestuur.", other: "Gebruik 'n ander e-pos" };
  const p = await tab({ lang }), n = (s) => `${lang}-${s}`;
  await p.goto(SITE + "/login?next=/funding", { waitUntil: "networkidle" }); await shot(p, n("0-sign-in"));
  await p.getByRole("link", { name: W.link }).click(); ok(await seen(p, W.h1), `${lang}: the link opens the first step`, p.url());
  ok(p.url().endsWith("/forgot-password?next=%2Ffunding"), `${lang}: keeps where they were going`);
  await fits(p, n("email step")); await p.fill("[name=email]", "thandi@sunnybakery.example"); await shot(p, n("1-email"));
  await p.click(".sx-submit"); ok(await seen(p, W.h2), `${lang}: on to the code`);
  await p.waitForTimeout(300); ok(await p.evaluate(() => document.activeElement?.getAttribute("name")) === "code", `${lang}: ready to type the code`);
  await fits(p, n("code step"));
  await p.fill("[name=code]", "111111"); await p.fill("[name=password]", "sunny-bread-7"); await p.click(".sx-submit");
  ok(await seen(p, W.bad), `${lang}: a wrong code says so`); ok(await p.inputValue("[name=password]") === "sunny-bread-7", `${lang}: the typed password stays`); await shot(p, n("3-wrong-code"));
  await p.getByRole("button", { name: W.again }).click(); ok(await seen(p, W.newest), `${lang}: another code`); ok(await p.inputValue("[name=code]") === "", `${lang}: the old code is cleared`);
  await fits(p, n("another code"));
  await p.fill("[name=code]", "482 915"); ok(await p.inputValue("[name=code]") === "482915", `${lang}: a code with a space is taken`); await p.fill("[name=password]", "short"); await p.click(".sx-submit"); await p.waitForTimeout(400);
  ok(await p.locator("[name=password]:invalid").count() === 1, `${lang}: a short password is not sent`);
  await p.fill("[name=password]", "sunny-bread-7"); await p.click(".sx-submit"); ok(await seen(p, W.h3), `${lang}: saved`);
  await fits(p, n("done")); await shot(p, n("4-saved"));
  if (lang === "af") ok(!/\b(your|password|account|email|code|sign)\b/i.test(await text(p)), "af: no English left", await text(p));
  const c = await p.locator(".sx-reset-done").evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]); ok(c[0] !== c[1], `${lang}: the button can be read`, c.join(" on "));
  await p.locator(".sx-reset-done").click(); await p.waitForURL("**/login?next=%2Ffunding"); await p.waitForLoadState("networkidle");
  await p.fill("[name=email]", "thandi@sunnybakery.example"); await p.fill("[name=password]", "sunny-bread-7"); await p.click(".sx-submit");
  await p.locator("[name=two_factor_code]").waitFor({ timeout: 15000 }).catch(() => {}); ok(await p.locator("[name=two_factor_code]").count() === 1, `${lang}: the new password is right, and two-factor still asks its code`); await shot(p, n("5-two-factor"));
  ok(p.errors.length === 0, `${lang}: no page errors`, p.errors.join(";")); await p.context().close();
}
try {
  await whole("en"); await whole("af");
  let p = await tab(); await p.goto(SITE + "/forgot-password", { waitUntil: "networkidle" }); await p.fill("[name=email]", "thandi@sunnybakery.example"); await p.click(".sx-submit"); await seen(p, "Check your email.");
  const known = await text(p); await p.fill("[name=code]", "482915"); await p.fill("[name=password]", "sunny-bread-7"); await shot(p, "en-2-code");
  await p.getByRole("button", { name: "Use another email" }).click(); ok(await seen(p, "Choose a new password."), "use another email goes back"); await p.fill("[name=email]", "nobody@sunnybakery.example"); await p.click(".sx-submit"); await seen(p, "Check your email.");
  ok((await text(p)) === known, "an email nobody has shows the same page"); await p.context().close();
  p = await tab(); await p.goto(SITE + "/forgot-password", { waitUntil: "networkidle" }); await p.fill("[name=email]", "slow@sunnybakery.example"); await p.click(".sx-submit"); await p.waitForTimeout(500);
  ok(await p.locator(".sx-submit [aria-hidden=true]").count() === 1 && await p.locator(".animate-spin").count() === 0 && await p.locator(".sx-submit").isDisabled(), "waiting: shimmers, no spinner, can't be pressed twice"); await p.screenshot({ path: `${OUT}/en-waiting.png` });
  await seen(p, "Check your email."); await p.context().close();
  p = await tab(); await p.goto(SITE + "/forgot-password", { waitUntil: "networkidle" }); await p.fill("[name=email]", "many@sunnybakery.example"); await p.click(".sx-submit"); ok(await seen(p, "Too many tries. Wait a few minutes"), "too many tries says to wait"); await shot(p, "en-6-too-many");
  await p.fill("[name=email]", "down@sunnybakery.example"); await p.click(".sx-submit"); ok(await seen(p, "Something went wrong on our side."), "the server away: says it's us"); await p.context().close();
  p = await tab({ width: 1440, height: 900 }); await p.goto(SITE + "/forgot-password", { waitUntil: "networkidle" }); await p.fill("[name=email]", "thandi@sunnybakery.example"); await p.click(".sx-submit"); await seen(p, "Check your email."); await shot(p, "en-2-code-desktop"); await p.context().close();
} catch (e) { ok(false, "threw", e.message); }
await browser.close();
lines.push(bad ? `RESULT ${bad} failed of ${lines.length}` : `RESULT all ${lines.length} passed`); console.log(lines.at(-1)); fs.writeFileSync(`${OUT}/checks.txt`, lines.join("\n") + "\n"); process.exit(bad ? 1 : 0);
