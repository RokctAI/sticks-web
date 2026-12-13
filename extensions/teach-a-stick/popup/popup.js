// Popup screens: link, ready, recording, sent. Text only, no video.
const app = document.getElementById("app");
const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const ask = (msg) => new Promise((r) => chrome.runtime.sendMessage(msg, r));

const PRIVACY =
  '<div class="note">🔒 Passwords and card numbers are never recorded. No video, only your steps as text.</div>';

const screens = {
  link: () => `<h1>Link your Stick</h1><p>Paste the teach link from your Stick's page in the Sticks app.</p>
    <label for="u">Teach link</label><input class="field" id="u" placeholder="https://…">
    <button class="btn" id="save">Link Stick</button><p id="msg" class="err"></p>`,
  ready: (
    s,
  ) => `<h1>Show ${esc(s.stickName)} a task</h1><p>Press Teach, then do the task once as you normally would. ${esc(s.stickName)} turns your steps into a checklist skill and asks about anything unclear.</p>
    <button class="btn" id="teach">● Teach</button>${PRIVACY}`,
  recording: (
    s,
  ) => `<div class="live"><span class="dot"></span>Recording · ${s.steps.length} steps</div>
    <ol>${s.steps.length ? s.steps.map((t, i) => `<li class="${t.redacted ? "private" : ""}"><span>${i + 1}</span>${esc(t.text)}</li>`).join("") : "<li><span></span>Do the task in this tab. Each step appears here.</li>"}</ol>
    <div class="row"><button class="btn ghost" id="cancel">Cancel</button><button class="btn rec" id="done">Done</button></div>${PRIVACY}`,
  sent: (
    s,
  ) => `<h1 class="ok">Sent to ${esc(s.stickName)}</h1><p>${esc(s.stickName)} is writing the skill from your ${s.sentCount} steps. It will ask you any questions in the Sticks app, then do a trial run while you watch.</p>
    <button class="btn ghost" id="again">Teach another task</button>`,
};

async function render(view) {
  const s = await ask({ type: "teach:status" });
  const v = view || (!s.linked ? "link" : s.recording ? "recording" : "ready");
  document.getElementById("who").textContent = s.linked ? s.stickName : "";
  app.innerHTML = screens[v](s);
  const on = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.onclick = fn;
  };
  on("save", async () => {
    const r = await ask({
      type: "teach:link",
      url: document.getElementById("u").value.trim(),
    });
    r.ok ? render() : (document.getElementById("msg").textContent = r.error);
  });
  on("teach", async () => {
    await ask({ type: "teach:start" });
    render();
  });
  on("cancel", async () => {
    await ask({ type: "teach:cancel" });
    render();
  });
  on("done", async () => {
    const r = await ask({ type: "teach:done" });
    r.ok ? render("sent") : alertInline(r.error);
  });
  on("again", () => render());
}
function alertInline(t) {
  const p = document.createElement("p");
  p.className = "err";
  p.textContent = t;
  app.appendChild(p);
}
render();
