// A stand-in for the hub, with the hub's own sentences.
import http from "node:http";
const plans = [["Free (Monthly)", 0], ["Pro (Monthly)", 20], ["Team (Monthly)", 50]].map(([plan_name, cost]) => ({
  name: plan_name, plan_name, item: plan_name, cost, currency: "USD", billing_cycle: "Monthly", allow_self_subscription: 1, category: "Sticks", plan_category: "Sticks", is_ai: 1, billing_interval: "Month" }));
let state = { state: "Awaiting Payment" };
export const calls = [];
const no = (error, status = 417) => ({ status, body: { error } });
const yes = (message) => ({ status: 200, body: { message } });
function answer(cmd, p) {
  if (cmd === "control:get_subscription_plans") return yes(plans);
  if (cmd === "control:get_pricing_metadata") return yes({ currency: "ZAR", country_name: "South Africa", exchange_rate: 18.5, base_currency: "USD" });
  if (cmd === "control:onboarding_state") return yes({ email_verified: false });
  if (cmd === "control:payfast_signup_status") return state === "down" ? no("internal error", 500) : yes(state);
  if (cmd !== "control:provision_new_tenant") return no("not found", 404);
  const who = p.email.split("@")[0];
  if (p.voucher_code === "OLD30") return no("That coupon has expired.");
  if (p.voucher_code === "PROONLY") return no("That coupon does not work for this plan. It works for: Pro, Team.");
  switch (who) {
    case "used": return no("A user with this email address already exists.");
    case "room": return yes({ status: "failed", alert: { title: "No Capacity", message: `We could not find room for '${p.company_name}' right now. Our team has been notified; please try again later.` } });
    case "taken": return yes({ status: "failed", alert: { title: "Existing Subscription Found", message: `A subscription for '${p.company_name}' already exists. If you need assistance, please contact support.` } });
    case "norate": return no("We can't take payments right now. Please try again in a few minutes.");
    case "fault": return no("internal error", 500);
    case "auth": return no("invalid token", 401);
    case "new": return no("A sentence nobody knows yet.");
    case "pay": state = { state: "Awaiting Payment" }; return yes({ status: "payment_required", payment_claim: "claim-1", payment: { url: "https://sandbox.payfast.co.za/eng/process", fields: { m_payment_id: "pf-1", amount: "370.00" } } });
    case "ok": return yes({ status: "success", site_name: "sunny.usesticks.com", onboarding_token: "tok" });
  }
  return no("unexpected " + who, 500);
}
http.createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    if (req.url === "/__state") { state = JSON.parse(raw); return res.end("ok"); }
    if (req.url === "/__calls") return res.end(JSON.stringify(calls));
    let b = {}; try { b = JSON.parse(raw || "{}"); } catch {}
    calls.push(b.cmd);
    if (b.payload?.email?.startsWith("gone@")) return req.socket.destroy();
    const a = answer(b.cmd, b.payload ?? {});
    res.writeHead(a.status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(a.body));
  });
}).listen(8899, "127.0.0.1");
