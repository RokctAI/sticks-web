// Run: node tests/describe.test.js  (uses the preinstalled Playwright Chromium)
const { chromium } = require("playwright");
const fs = require("fs"),
  path = require("path"),
  assert = require("assert");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.setContent(`<form aria-label="Invoice"><label for=c>Customer name</label><input id=c>
    <input type=password id=pw><input name="card_number"><input autocomplete="cc-number" id=cc>
    <button type=submit>Submit</button><button id=icon><svg></svg></button></form>`);
  await p.addScriptTag({
    content: fs.readFileSync(
      path.join(__dirname, "../lib/describe.js"),
      "utf8",
    ),
  });
  const r = await p.evaluate(() => {
    const D = StickDescribe,
      q = (s) => document.querySelector(s);
    return {
      cust: D.describe(q("#c")),
      sub: D.describe(q("button[type=submit]")),
      icon: D.describe(q("#icon")),
      sens: ["#c", "#pw", "[name=card_number]", "#cc"].map((s) =>
        D.isSensitive(q(s)),
      ),
      line: D.sentence({
        action: "type",
        value: "Acme",
        target: D.describe(q("#c")),
      }),
    };
  });
  assert.equal(r.cust.name, "Customer name");
  assert.equal(r.cust.role, "textbox");
  assert.equal(r.cust.form, "Invoice");
  assert.equal(r.sub.name, "Submit");
  assert.equal(r.sub.role, "button");
  assert.equal(r.icon.needsImage, true);
  assert.deepEqual(r.sens, [false, true, true, true]);
  assert.equal(
    r.line,
    'Type "Acme" into the "Customer name" textbox in the Invoice form',
  );
  console.log("all describe tests passed");
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
