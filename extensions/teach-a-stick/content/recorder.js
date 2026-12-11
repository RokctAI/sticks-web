// Records the user's steps as text while teaching is on. Never records video.
(function () {
  const D = self.StickDescribe;
  let on = false;
  const lastTyped = new WeakMap();

  chrome.runtime.sendMessage({ type: "teach:status" }, (r) => {
    on = !!(r && r.recording);
  });
  chrome.runtime.onMessage.addListener((m) => {
    if (m.type === "teach:state") on = m.recording;
  });

  function send(action, el, extra) {
    const target = D.describe(el);
    const step = {
      action,
      target,
      url: location.href,
      title: document.title,
      at: new Date().toISOString(),
      ...extra,
    };
    step.text = D.sentence(step);
    chrome.runtime.sendMessage({
      type: "teach:step",
      step,
      cropNeeded: target.needsImage,
      keyStep: action === "submit",
    });
  }

  function actionable(n) {
    return (
      n.closest &&
      n.closest(
        "a[href],button,input,select,textarea,summary,label,[role=button],[role=link],[role=tab],[role=menuitem],[role=option],[role=checkbox],[onclick],[tabindex]",
      )
    );
  }

  document.addEventListener(
    "click",
    (e) => {
      if (!on) return;
      const el = actionable(e.target);
      if (
        !el ||
        (["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName) &&
          !["submit", "button", "checkbox", "radio"].includes(el.type))
      )
        return;
      if (el.type === "checkbox" || el.type === "radio") return; // handled by change
      send("click", el);
    },
    true,
  );

  document.addEventListener(
    "change",
    (e) => {
      if (!on) return;
      const el = e.target;
      if (el.tagName === "SELECT")
        return send("select", el, {
          value: (el.selectedOptions[0] || {}).text || "",
        });
      if (el.type === "checkbox" || el.type === "radio")
        return send("check", el, { value: el.checked });
      if (["INPUT", "TEXTAREA"].includes(el.tagName) || el.isContentEditable) {
        if (lastTyped.get(el) === el.value) return;
        lastTyped.set(el, el.value);
        const redacted = D.isSensitive(el);
        send("type", el, redacted ? { redacted: true } : { value: el.value });
      }
    },
    true,
  );

  document.addEventListener(
    "submit",
    (e) => {
      if (on) send("submit", e.target);
    },
    true,
  );
})();
