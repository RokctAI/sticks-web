import fs from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(process.env.TOOLS + "/package.json")("playwright");
const SITE = "http://localhost:3000", DEAD = "http://localhost:3001", OUT = process.env.OUT;
fs.mkdirSync(OUT, { recursive: true });
const lines = []; let bad = 0;
const ok = (c, what, extra = "") => { if (!c) bad++; lines.push(`CHECK ${c ? "ok  " : "FAIL"} ${what} ${extra}`); console.log(lines.at(-1)); };
const setState = (s) => fetch("http://127.0.0.1:8899/__state", { method: "POST", body: JSON.stringify(s) });
const browser = await chromium.launch();
async function tab({ lang = "en", width = 390, height = 844, theme = "light" } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: theme, locale: "en-ZA", extraHTTPHeaders: { "x-vercel-ip-country": "ZA" } });
  await ctx.addCookies([{ name: "rk-lang", value: lang, url: SITE }]);
  await ctx.addInitScript((t) => { try { localStorage.setItem("theme", t); } catch {} }, theme);
  await ctx.route("https://sandbox.payfast.co.za/**", (r) => r.fulfill({ contentType: "text/html", body: `<h1>PayFast stand-in</h1><a id=stop href="${SITE}/register">Cancel</a><a id=paid href="${SITE}/register/paid">Paid</a>` }));
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  return page;
}
async function fill(page, who, { company = "Sunny Bakery", coupon, life } = {}) {
  if (life) await page.getByRole("radio").nth(1).click();
  else await page.fill("[name=company_name]", company);
  await page.selectOption("[name=plan]", "Team");
  await page.fill("[name=full_name]", "Thandi Nkosi");
  await page.fill("[name=email]", `${who}@example.com`);
  await page.fill("[name=password]", "Chosen-pass1");
  if (coupon) { await page.click(".sx-coupon-open"); await page.fill("[name=voucher_code]", coupon); }
}
const press = (page) => page.click(".sx-submit");
const box = (page) => page.locator(".sx-refused");
const kept = async (page) => page.evaluate(() => Object.fromEntries([...new FormData(document.querySelector(".sx-auth-form"))]));
async function refused(who, want, opts = {}) {
  const page = await tab(opts);
  await page.goto(SITE + "/register", { waitUntil: "networkidle" });
  ok((await box(page).count()) === 0, `${who}: nothing before pressing`);
  await fill(page, who, opts);
  await press(page);
  await box(page).waitFor({ timeout: 30000 }).catch(() => {});
  const text = (await box(page).count()) ? (await box(page).innerText()).replace(/\n+/g, " | ") : "(none)";
  ok(want.every((w) => text.includes(w)), `${who}${opts.lang === "af" ? " (af)" : ""}: says it`, text);
  ok(text.includes("help@usesticks.com") && (await box(page).locator('a[href="mailto:help@usesticks.com"]').count()) === 1, `${who}: gives the help address`);
  const k = await kept(page);
  ok((opts.life || k.company_name === (opts.company ?? "Sunny Bakery")) && k.full_name === "Thandi Nkosi" && k.email === `${who}@example.com` && k.password === "Chosen-pass1" && k.plan === "Team" && (!opts.coupon || k.voucher_code === opts.coupon), `${who}: keeps what was typed`);
  ok((await page.locator("#hub-pin-0").count()) === 0, `${who}: no code step`);
  await page.waitForTimeout(1200); // the page scrolls smoothly
  const r = await box(page).boundingBox();
  ok(r && r.y >= 0 && r.y + r.height <= 844, `${who}: the reason is on the screen`, JSON.stringify(r));
  ok(await page.locator(".sx-submit").isEnabled(), `${who}: the button works again`);
  ok(page.errors.length === 0, `${who}: no page errors`, page.errors.join(";"));
  return page;
}
const NOT = "Your sign-up didn't go through", UNSURE = "We can't tell if your sign-up went through";
const jobs = [
  () => refused("used", [NOT, "That email already has an account.", "Sign in with it"]).then((p) => p.screenshot({ path: `${OUT}/used-en-phone-light.png` })),
  () => refused("used", ["Jou registrasie het nie deurgegaan nie", "reeds 'n rekening", "Meld daarmee aan"], { lang: "af" }).then((p) => p.screenshot({ path: `${OUT}/used-af-phone-light.png` })),
  () => refused("room", [NOT, "We couldn't set up your account just now."]),
  () => refused("taken", [NOT, "There is already an account called Ann's \"Shop\" {name}.", "company name"], { company: "Ann's \"Shop\" {name}" }),
  () => refused("taken", [NOT, "There is already an account called Thandi Nkosi.", "middle name"], { life: true }),
  () => refused("norate", [NOT, "can't take payments right now, so nothing was charged"]),
  () => refused("fault", [UNSURE, "Try again in a minute"]),
  () => refused("gone", [UNSURE, "Try again in a minute"]),
  () => refused("auth", [NOT, "The fault is on our side"]),
  () => refused("new", [NOT, "A sentence nobody knows yet."]),
  () => refused("x", [NOT, "That coupon has expired."], { coupon: "OLD30" }).then((p) => p.screenshot({ path: `${OUT}/coupon-en-phone-light.png` })),
  () => refused("x", ["Dit werk op Pro, Team."], { coupon: "PROONLY", lang: "af" }),
  async () => { const p = await refused("used", [NOT], { width: 1440, height: 844 }); await p.screenshot({ path: `${OUT}/used-en-desktop-light.png` }); },
  async () => { const p = await refused("used", [NOT], { theme: "dark" }); await p.screenshot({ path: `${OUT}/used-en-phone-dark.png` }); },
  async () => { // the refusal goes away on the next try, and a good one goes on
    const p = await refused("used", [NOT]);
    await p.fill("[name=email]", "ok@example.com"); await press(p);
    await p.locator("#hub-pin-0").waitFor({ timeout: 30000 }).catch(() => {});
    ok((await p.locator("#hub-pin-0").count()) === 1, "a second try that works goes on to the code");
  },
  async () => { // our own site can't be reached
    const p = await tab(); await p.goto(SITE + "/register", { waitUntil: "networkidle" }); await fill(p, "ok");
    await p.route("**/register", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
    await press(p); await box(p).waitFor({ timeout: 15000 }).catch(() => {});
    ok((await box(p).innerText().catch(() => "")).includes(UNSURE), "no connection: the page stays and says so");
    ok((await kept(p)).email === "ok@example.com", "no connection: keeps what was typed");
  },
  async () => { // the hub is down when the page opens
    const p = await tab(); await p.goto(DEAD + "/register"); await box(p).waitFor({ timeout: 40000 }).catch(() => {});
    ok((await box(p).innerText().catch(() => "")).includes("We couldn't load the plans."), "no plans: says so");
  },
  async () => { // widths
    for (const lang of ["en", "af"]) for (const width of [320, 360, 390, 768, 1024, 1440]) {
      const p = await tab({ lang, width }); await p.goto(SITE + "/register", { waitUntil: "networkidle" });
      await fill(p, "used"); await press(p); await box(p).waitFor({ timeout: 30000 }).catch(() => {});
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      ok(over <= 0 && (await box(p).count()) === 1, `fits at ${width} (${lang})`, String(over));
      await p.context().close();
    }
  },
];
for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map((j) => j().catch((e) => ok(false, "job threw", e.message))));
// one after another: they share the hub's payment state
const pay = async (opts) => { const p = await tab(opts); await p.goto(SITE + "/register", { waitUntil: "networkidle" }); await fill(p, "pay"); await press(p); await p.waitForURL("https://sandbox.payfast.co.za/**", { timeout: 30000 }); return p; };
try {
  let p = await pay();
  await p.click("#stop"); await box(p).waitFor({ timeout: 20000 }).catch(() => {});
  let t = (await box(p).innerText().catch(() => "")).replace(/\n+/g, " | ");
  ok(t.includes("Your sign-up isn't finished"), "stopped at PayFast: the form says so", t);
  let k = await kept(p);
  ok(k.company_name === "Sunny Bakery" && k.full_name === "Thandi Nkosi" && k.email === "pay@example.com" && k.plan === "Team" && k.password === "", "stopped at PayFast: the form is as it was, without the password", JSON.stringify(k));
  await p.waitForTimeout(1200); await p.screenshot({ path: `${OUT}/stopped-en-phone-light.png` });
  ok(!(await p.evaluate(() => JSON.stringify(sessionStorage))).includes("Chosen-pass1"), "the password is not kept in the browser");
  await p.context().close();
  p = await pay(); await p.goBack(); await box(p).waitFor({ timeout: 20000 }).catch(() => {});
  ok((await box(p).innerText().catch(() => "")).includes("isn't finished"), "Back button from PayFast says the same"); await p.context().close();
  const card = (q) => q.locator(".sx-card-page").innerText({ timeout: 10000 }).then((x) => x.replace(/\n+/g, " | "));
  const framed = (q) => q.evaluate(() => ({ header: !!document.querySelector(".stx.sx-auth header"), orange: [...document.querySelectorAll(".stx *")].some((e) => /236, 122, 60/.test(getComputedStyle(e).cssText || getComputedStyle(e).color + getComputedStyle(e).borderColor + getComputedStyle(e).backgroundColor)), old: document.querySelectorAll(".hub-card").length, spin: document.querySelectorAll(".animate-spin").length }));
  p = await pay(); await p.clock.install(); await p.click("#paid"); await p.waitForTimeout(1500);
  t = await card(p); ok(t.includes("Waiting for PayFast") && !t.includes("Payment received"), "after PayFast: does not say received before it is", t);
  let f = await framed(p); ok(f.header && !f.orange && !f.old && !f.spin, "after PayFast: the site's header, no orange, no old card, no spinner", JSON.stringify(f));
  ok((await p.locator(".sx-shimmer").count()) === 2, "after PayFast: shimmers while it waits");
  await p.screenshot({ path: `${OUT}/paid-1-waiting-en-phone-light.png` });
  await p.clock.runFor(61000); await p.waitForTimeout(500);
  t = await card(p); ok(t.includes("PayFast hasn't told us about a payment yet") && t.includes("If you paid, don't sign up again") && t.includes("Nothing was charged. Go back and sign up again.") && t.includes("Back to sign up"), "no word from PayFast after a minute: says what to do", t);
  await p.screenshot({ path: `${OUT}/paid-2-no-word-en-phone-light.png` });
  await setState({ state: "Paid", email: "pay@example.com" }); await p.clock.runFor(16000); await p.waitForTimeout(800);
  t = await card(p); ok(t.includes("Payment received") && t.includes("We're making your account") && !t.includes("longer than usual"), "says received once PayFast told the hub", t);
  await setState("down"); await p.clock.runFor(4000); await p.waitForTimeout(500);
  t = await card(p); ok(t.includes("Payment received"), "the hub can't be reached: what we knew still holds", t);
  await setState({ state: "Paid", email: "pay@example.com" }); await p.clock.runFor(61000); await p.waitForTimeout(800);
  t = await card(p); ok(t.includes("We have your payment") && t.includes("longer than usual") && t.includes("You don't need to sign up or pay again") && t.includes("We'll email you at pay@example.com"), "paid, not made after a minute: says so", t);
  await setState({ state: "Setup Failed", message: "We could not set up 'Sunny Bakery' right now. Please try again later.", email: "pay@example.com" }); await p.clock.runFor(16000); await p.waitForTimeout(800);
  t = await card(p); ok(t.includes("We have your payment") && t.includes("We know about it and we're working on it") && t.includes("You don't need to sign up or pay again") && t.includes("We'll email you at pay@example.com") && !/try again|wasn't made/i.test(t), "Setup Failed: we know, no need to sign up again, we email you", t);
  ok(t.includes("Questions? Write to help@usesticks.com"), "paid and late: gives the help address", t);
  f = await framed(p); ok(f.header && !f.orange && !f.old, "that page has the site's header too", JSON.stringify(f));
  await p.screenshot({ path: `${OUT}/paid-3-late-en-phone-light.png` });
  await setState({ state: "Provisioning", onboarding_token: "tok", email: "pay@example.com" }); await p.clock.runFor(61000);
  await p.locator("#hub-pin-0").waitFor({ timeout: 20000 }).catch(() => {}); ok((await p.locator("#hub-pin-0").count()) === 1, "made while they wait: it takes them on to the code");
  await p.goto(SITE + "/register", { waitUntil: "networkidle" });
  ok((await p.inputValue("[name=email]")) === "", "then the kept form is gone"); await p.context().close();
  // every state, both languages, all widths
  const states = { waiting: { state: "Awaiting Payment" }, late: { state: "Setup Failed", email: "thandi@sunnybakery.example" }, made: { state: "Provisioning" }, cancelled: { state: "Cancelled" },
    freeWaiting: { state: "Awaiting Payment", nothing_today: true }, freeLate: { state: "Setup Failed", nothing_today: true, email: "thandi@sunnybakery.example" }, withdrawn: { state: "Setup Failed", message: "Your payment was cancelled before your account was made.", nothing_today: false } };
  const says = { freeLate: /Your card is saved.*sign up again.*Nothing was charged today/, freeWaiting: /your card is saved/, withdrawn: /Payment cancelled.*You paid, then cancelled.*been told/ };
  for (const lang of ["en", "af"]) for (const [name, st] of Object.entries(states)) {
    await setState({ state: "Awaiting Payment" }); p = await pay({ lang }); await setState(st); await p.click("#paid"); await p.locator(".sx-card-page").waitFor({ timeout: 20000 }); await p.waitForTimeout(1200);
    t = await card(p); f = await framed(p);
    ok((name === "waiting" || name === "freeWaiting") !== t.includes("help@usesticks.com"), `${name} (${lang}): the help address once it waits no longer`, t); ok(f.header && !f.orange && !f.old && p.errors.length === 0, `${name} (${lang}): in the site's frame, no page errors`, t);
    if (lang === "en" && says[name]) ok(says[name].test(t) && !(name === "freeLate" && /have your payment|pay again/.test(t)) && !(name === "withdrawn" && /working on it|email you/.test(t)), `${name}: the right words`, t);
    if (lang === "af") ok(!/\b(your|payment|account|sign up|email)\b/i.test(t.replace(/\S+@\S+/g, "")), `${name}: no English left on the Afrikaans page`, t);
    for (const width of [320, 360, 390, 768, 1024, 1440]) { await p.setViewportSize({ width, height: 844 }); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(over <= 0, `${name} (${lang}) fits at ${width}`, String(over));
      if (width === 1440 && name === "late") await p.screenshot({ path: `${OUT}/paid-late-${lang}-desktop-light.png` }); }
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200);
    if (name !== "waiting") await p.screenshot({ path: `${OUT}/paid-${name}-${lang}-phone-light.png` });
    await p.context().close();
  }
  await setState({ state: "Awaiting Payment" }); p = await pay(); await setState({ state: "Awaiting Payment", nothing_today: true, email: "pay@example.com" }); await p.clock.install(); await p.click("#paid"); await p.waitForTimeout(1500); await p.clock.runFor(61000); await p.waitForTimeout(500);
  t = await card(p); ok(t.includes("If you stopped before saving your card") && t.includes("If you saved your card, don't sign up again") && t.includes("PayFast tells us again by itself. We'll email you at pay@example.com") && !/about a payment|before paying/.test(t), "free days, no word after a minute: the right words", t);
  await p.screenshot({ path: `${OUT}/free-no-word-en-phone-light.png` }); await p.context().close();
  await setState({ state: "Awaiting Payment" }); p = await pay({ lang: "af" }); await setState({ state: "Paid" }); await p.click("#stop"); await p.waitForURL("**/register/paid", { timeout: 20000 }).catch(() => {});
  ok(p.url().endsWith("/register/paid"), "paid after all: the form sends them on"); await p.getByText("Betaling ontvang").waitFor({ timeout: 10000 }).catch(() => {}); ok((await card(p)).includes("Betaling ontvang"), "in Afrikaans", await card(p));
  await p.context().close();
  for (const [lang, top, name] of [["en", "Top", "Back to top"], ["af", "Bo", "Terug na bo"]]) {
    p = await tab({ lang }); await p.goto(SITE + "/", { waitUntil: "load" }); await p.evaluate(() => scrollTo(0, 3000)); await p.waitForTimeout(1500);
    const b = p.locator("[data-back-to-top]").first(); ok((await b.innerText()).trim() === top && (await b.getAttribute("aria-label")) === name, `the button at the bottom says ${top}`, await b.innerText());
    if (lang === "af") await p.screenshot({ path: `${OUT}/top-af-phone-light.png` });
    const foot = p.locator("footer.foot"); await foot.scrollIntoViewIfNeeded(); await p.waitForTimeout(1200);
    ok((await foot.locator('a[href="mailto:help@usesticks.com"]').innerText()) === "help@usesticks.com", `the footer gives the help address (${lang})`);
    for (const width of [320, 360, 390, 768, 1024, 1440]) { await p.setViewportSize({ width, height: 844 }); await p.waitForTimeout(150); const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); const cut = await foot.evaluate((e) => [...e.querySelectorAll("a, b, .credit")].filter((x) => { const r = x.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }).length); ok(over <= 0 && !cut, `the footer fits at ${width} (${lang})`, `${over} ${cut}`);
      if (lang === "en" && (width === 390 || width === 1440)) { await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(9000); await p.screenshot({ path: `${OUT}/footer-en-${width}-light.png` }); } }
    ok(!p.errors.some((e) => /hydrat|did not match/i.test(e)), `no mismatch with the server's page (${lang})`, p.errors.join(";")); await p.context().close();
  }
} catch (e) { ok(false, "payment part threw", e.message); }
await browser.close();
lines.push(bad ? `RESULT ${bad} failed of ${lines.length}` : `RESULT all ${lines.length} passed`); console.log(lines.at(-1));
fs.writeFileSync(`${OUT}/checks.txt`, lines.join("\n") + "\n");
process.exit(bad ? 1 : 0);
