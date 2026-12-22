// A stand-in for the hub: the replies core's pulsar/user_api_v16.py gives. Made-up accounts.
import http from "node:http";
let password = "old-password", used = false, asks = 0; const calls = [];
const say = (message, status_code = 200, data) => ({ message, status_code, ...(data ? { data } : {}) });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function answer(cmd, p) {
  if (cmd === "api.user.forgot_password") { if (p.user.startsWith("slow")) await wait(2500); if (p.user.startsWith("many")) return say("Too many requests. Try again later.", 429); if (p.user.startsWith("down")) return null; asks++; used = false; return say("If a user with this email/phone exists, a password reset code has been sent."); }
  if (cmd === "api.user.forgot_password_confirm") { if (p.verify_code !== "482915" || used) return say("Invalid or expired verification code", 400); used = true; password = p.password; return say("Password updated successfully"); }
  if (cmd === "api.platform.sign_in_at") return undefined;
  if (cmd === "api.user.login") return p.pwd === password ? say("Two-factor code required", 200, { two_factor_required: true, tmp_id: "c1", method: "OTP App", setup: true }) : say("Invalid login credentials", 401);
  return undefined;
}
http.createServer((req, res) => { let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", async () => {
  if (req.url === "/__calls") return res.end(JSON.stringify(calls));
  let b = {}; try { b = JSON.parse(raw || "{}"); } catch {}
  if (b.cmd) calls.push([b.cmd, b.payload]);
  const a = b.cmd ? await answer(b.cmd, b.payload ?? {}) : undefined;
  if (a === null) return req.socket.destroy();
  res.writeHead(a ? 200 : 404, { "Content-Type": "application/json" }); res.end(JSON.stringify(a ? { message: a } : { error: "not found" })); }); }).listen(8899, "127.0.0.1");
