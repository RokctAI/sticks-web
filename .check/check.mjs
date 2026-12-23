import fs from "node:fs";
const SITE = "http://localhost:3000"; const lines = []; let bad = 0;
const ok = (c, what, extra = "") => { if (!c) bad++; lines.push(`${c ? "ok  " : "FAIL"} ${what} ${extra}`); console.log(lines.at(-1)); };
const VALUES = /K111|S222|R333/;
function person() {
  const jar = new Map();
  const go = async (path, init = {}) => {
    const res = await fetch(SITE + path, { redirect: "manual", ...init, headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...(init.headers ?? {}) } });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(";"); const i = kv.indexOf("="); const v = kv.slice(i + 1); v ? jar.set(kv.slice(0, i), v) : jar.delete(kv.slice(0, i)); }
    return { status: res.status, to: res.headers.get("location"), text: await res.text() };
  };
  const csrf = async () => JSON.parse((await go("/api/auth/csrf")).text).csrfToken;
  const signIn = async (email, password) => go("/api/auth/callback/credentials", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ csrfToken: await csrf(), email, password, is_paas: "true" }) });
  return { go, csrf, signIn };
}
try {
  const guest = person();
  ok((await guest.go("/api/auth/session")).text === "null", "nobody signed in: no session");
  ok((await guest.go("/handson")).status === 307 || (await guest.go("/handson")).status === 302, "nobody signed in: the panel asks to sign in");
  ok((await guest.go("/admin")).status === 404, "nobody signed in: /admin is not found", String((await guest.go("/admin")).status));
  const wrong = person(); await wrong.signIn("ann@example.invalid", "wrong"); ok((await wrong.go("/api/auth/session")).text === "null", "a wrong password signs nobody in");
  for (const [who, role] of [["ann", "user"], ["boss", "System Manager"]]) {
    const p = person(); await p.signIn(`${who}@example.invalid`, "right-password");
    const read = await p.go("/api/auth/session"); const user = JSON.parse(read.text)?.user;
    ok(user?.email === `${who}@example.invalid` && user?.roles?.[0] === role && !!user?.plan, `${who}: signed in, with name, role and plan`, JSON.stringify(Object.keys(user ?? {})));
    ok(!VALUES.test(read.text), `${who}: session as read`);
    const upd = await p.go("/api/auth/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ csrfToken: await p.csrf(), data: { a: 1 } }) });
    ok(upd.status === 200 && JSON.parse(upd.text)?.user?.email === `${who}@example.invalid` && !VALUES.test(upd.text), `${who}: session as updated`, String(upd.status));
    const paths = ["/", "/landing", "/handson", "/admin", "/blog", "/funding", "/card", "/login", ...(who === "boss" ? ["/handson/control/fleet", "/handson/control/errors", "/handson/control/feature-switches"] : [])];
    for (const path of paths) for (const rsc of [false, true]) {
      const r = await p.go(path, rsc ? { headers: { RSC: "1" } } : {});
      ok(r.status < 500 && !VALUES.test(r.text), `${who}: ${path}${rsc ? " (data)" : ""}`, `${r.status} ${r.to ?? ""} ${r.text.length}`);
    }
    ok((await p.go("/admin")).status === 404, `${who}: /admin is not found`);
    ok((await p.go("/login")).to?.endsWith("/handson"), `${who}: the sign-in page goes on to the panel`);
    ok((await p.go("/handson")).status === 200, `${who}: the panel opens`);
  }
  const calls = JSON.parse(await (await fetch("http://127.0.0.1:8899/__calls")).text());
  const signed = [...new Set(calls.filter(([, a]) => a === "token K111boss:S222boss").map(([c]) => c))];
  ok(signed.some((c) => c.startsWith("control:")), "the website still signs the person's calls", signed.join(", "));
} catch (e) { ok(false, "threw", e.stack); }
lines.push(bad ? `RESULT ${bad} failed` : "RESULT all passed"); console.log(lines.at(-1)); process.exit(bad ? 1 : 0);
