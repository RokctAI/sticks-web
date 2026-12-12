// Holds the teaching session, adds image crops only where needed, and hands the steps to the Stick.
let session = null; // { id, startedAt, steps: [], tabId }

async function load() {
  session = (await chrome.storage.session.get("teach")).teach || null;
}
async function save() {
  await chrome.storage.session.set({ teach: session });
}
load();

async function broadcast() {
  const tabs = await chrome.tabs.query({});
  for (const t of tabs)
    chrome.tabs
      .sendMessage(t.id, { type: "teach:state", recording: !!session })
      .catch(() => {});
}

// Small crop around the element, used only when it has no readable name, plus key steps.
async function crop(windowId, rect) {
  try {
    const url = await chrome.tabs.captureVisibleTab(windowId, {
      format: "jpeg",
      quality: 60,
    });
    const bmp = await createImageBitmap(await (await fetch(url)).blob());
    const pad = 40,
      x = Math.max(0, rect.x - pad),
      y = Math.max(0, rect.y - pad);
    const w = Math.min(bmp.width - x, rect.w + pad * 2),
      h = Math.min(bmp.height - y, rect.h + pad * 2);
    const c = new OffscreenCanvas(Math.max(1, w), Math.max(1, h));
    c.getContext("2d").drawImage(bmp, x, y, w, h, 0, 0, w, h);
    const b = await c.convertToBlob({ type: "image/jpeg", quality: 0.7 });
    return (
      "data:image/jpeg;base64," +
      btoa(String.fromCharCode(...new Uint8Array(await b.arrayBuffer())))
    );
  } catch (_) {
    return null;
  }
}

// Teach link from the Stick's page in the Sticks app: https://<server>/teach/<stickId>?t=<token>
// GET <link> answers { name }; POST <link>/lessons takes the steps. The Stick never sees a person's login.
function parseLink(raw) {
  try {
    const u = new URL(raw);
    // The engine may sit under a path, e.g. https://abc.usesticks.com/sticks-engine/teach/<id>.
    const m = u.pathname.match(/^((?:\/[\w.-]+)*)\/teach\/([\w-]+)\/?$/);
    const token = u.searchParams.get("t");
    if (u.protocol !== "https:" || !m || !token) return null;
    return { base: `${u.origin}${m[1]}/teach/${m[2]}`, token };
  } catch (_) {
    return null;
  }
}

async function link(raw) {
  const l = parseLink(raw);
  if (!l)
    throw new Error(
      "That isn't a teach link. Copy it from your Stick's page in the Sticks app.",
    );
  const res = await fetch(l.base, {
    headers: { authorization: `Bearer ${l.token}` },
  });
  if (!res.ok)
    throw new Error(
      "This teach link has expired. Make a new one in the Sticks app.",
    );
  const { name } = await res.json();
  await chrome.storage.local.set({ stick: { ...l, name } });
}

async function deliver(steps) {
  const { stick } = await chrome.storage.local.get("stick");
  if (!stick) throw new Error("Link your Stick first");
  const res = await fetch(`${stick.base}/lessons`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${stick.token}`,
    },
    body: JSON.stringify({
      version: 1,
      startedAt: session.startedAt,
      endedAt: new Date().toISOString(),
      steps,
    }),
  });
  if (!res.ok) throw new Error(`Stick refused the lesson (${res.status})`);
  return res.json();
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  (async () => {
    if (m.type === "teach:status") {
      const { stick, lastSent } = await chrome.storage.local.get([
        "stick",
        "lastSent",
      ]);
      return reply({
        linked: !!stick,
        stickName: stick ? stick.name : "",
        recording: !!session,
        steps: session
          ? session.steps.map((s) => ({ text: s.text, redacted: !!s.redacted }))
          : [],
        sentCount: lastSent || 0,
      });
    }
    if (m.type === "teach:link") {
      try {
        await link(m.url);
        reply({ ok: true });
      } catch (e) {
        reply({ ok: false, error: e.message });
      }
      return;
    }
    if (m.type === "teach:start") {
      session = {
        id: crypto.randomUUID(),
        startedAt: new Date().toISOString(),
        steps: [],
      };
      await save();
      await broadcast();
      return reply({ ok: true });
    }
    if (m.type === "teach:cancel") {
      session = null;
      await save();
      await broadcast();
      return reply({ ok: true });
    }
    if (m.type === "teach:step" && session) {
      if (sender.tab && session.tabId == null) session.tabId = sender.tab.id;
      const step = m.step;
      if (m.cropNeeded || m.keyStep)
        step.image = await crop(sender.tab.windowId, step.target.rect);
      session.steps.push(step);
      await save();
      return reply({ ok: true });
    }
    if (m.type === "teach:done" && session) {
      try {
        const r = await deliver(session.steps);
        await chrome.storage.local.set({ lastSent: session.steps.length });
        session = null;
        await save();
        await broadcast();
        reply({ ok: true, result: r });
      } catch (e) {
        reply({ ok: false, error: e.message });
      }
      return;
    }
    reply({ ok: false });
  })();
  return true;
});
