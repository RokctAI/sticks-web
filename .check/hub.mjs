// A stand-in for the server with two made-up accounts.
import http from "node:http";
const calls = [];
const say = (message, status_code = 200, data) => ({ message, status_code, ...(data ? { data } : {}) });
function answer(cmd, p) {
  if (cmd === "api.user.login") {
    const boss = p.usr === "boss@example.invalid";
    if (p.pwd !== "right-password") return say("Invalid login credentials", 401);
    return say("Logged In", 200, { access_token: boss ? "K111boss:S222boss" : "K111ann:S222ann", refresh_token: "R333", user: { email: p.usr, firstname: boss ? "Boss" : "Ann", role: boss ? "System Manager" : "user", home_page: null, ...(boss ? { platform_admin: true } : {}) } });
  }
  if (cmd === "tenant.api.get_subscription_details") return { plan: "Pro (Monthly)", status: "Active", is_free_plan: 0 };
  if (cmd === "api.system.my_sdks") return { sdks: ["crm"] };
}
http.createServer((req, res) => { let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", () => {
  if (req.url === "/__calls") return res.end(JSON.stringify(calls));
  let b = {}; try { b = JSON.parse(raw || "{}"); } catch {}
  if (b.cmd) calls.push([b.cmd, req.headers.authorization ?? null]);
  const a = b.cmd ? answer(b.cmd, b.payload ?? {}) : undefined;
  res.writeHead(a ? 200 : 404, { "Content-Type": "application/json" }); res.end(JSON.stringify(a ? { message: a } : { error: "not found" })); }); }).listen(8899, "127.0.0.1");
