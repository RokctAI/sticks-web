// Turns a DOM element into a text description of a step target.
// Pure DOM reads, no screenshots. Shared by the recorder and the tests.
(function (root) {
  const SENSITIVE_AUTOCOMPLETE =
    /^(current-password|new-password|one-time-code|cc-|transaction-)/;
  const SENSITIVE_WORDS =
    /(pass(word|code)?|pin\b|cvv|cvc|card.?(number|no)|security.?code|ssn|id.?number|otp|secret|token|iban|account.?number)/i;

  function isSensitive(el) {
    if (!el || el.nodeType !== 1) return false;
    const type = (el.getAttribute("type") || "").toLowerCase();
    if (type === "password") return true;
    const ac = (el.getAttribute("autocomplete") || "").toLowerCase();
    if (ac.split(/\s+/).some((t) => SENSITIVE_AUTOCOMPLETE.test(t)))
      return true;
    const hints = [
      el.name,
      el.id,
      el.getAttribute("aria-label"),
      el.getAttribute("placeholder"),
      labelText(el),
    ].join(" ");
    return SENSITIVE_WORDS.test(hints);
  }

  function clean(s) {
    return (s || "").replace(/\s+/g, " ").trim().slice(0, 120);
  }

  function labelText(el) {
    const doc = el.ownerDocument;
    if (el.id) {
      const l = doc.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (l) return clean(l.textContent);
    }
    const wrap = el.closest && el.closest("label");
    return wrap ? clean(wrap.textContent) : "";
  }

  function accessibleName(el) {
    const by = el.getAttribute("aria-labelledby");
    if (by) {
      const t = by
        .split(/\s+/)
        .map((id) => el.ownerDocument.getElementById(id))
        .filter(Boolean)
        .map((n) => n.textContent)
        .join(" ");
      if (clean(t)) return clean(t);
    }
    return (
      clean(el.getAttribute("aria-label")) ||
      labelText(el) ||
      clean(el.getAttribute("placeholder")) ||
      clean(el.getAttribute("title")) ||
      clean(el.getAttribute("alt")) ||
      (["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName)
        ? ""
        : clean(el.innerText || el.textContent)) ||
      (el.type === "submit" || el.type === "button" ? clean(el.value) : "")
    );
  }

  function role(el) {
    const r = el.getAttribute("role");
    if (r) return r;
    const t = el.tagName.toLowerCase(),
      type = (el.getAttribute("type") || "").toLowerCase();
    if (t === "a" && el.hasAttribute("href")) return "link";
    if (t === "button" || ["submit", "button", "reset"].includes(type))
      return "button";
    if (t === "select") return "combobox";
    if (t === "textarea") return "textbox";
    if (t === "input")
      return (
        { checkbox: "checkbox", radio: "radio", search: "searchbox" }[type] ||
        "textbox"
      );
    return t;
  }

  function section(el) {
    const form = el.closest("form");
    const region = el.closest(
      "fieldset,section,[role=dialog],dialog,[role=region],nav,main,aside",
    );
    const heading = (n) => {
      if (!n) return "";
      const leg = n.querySelector("legend,h1,h2,h3,h4,[role=heading]");
      return clean(n.getAttribute("aria-label") || (leg && leg.textContent));
    };
    return {
      form: form
        ? clean(
            form.getAttribute("aria-label") ||
              form.getAttribute("name") ||
              form.id ||
              heading(form),
          )
        : "",
      region: heading(region),
    };
  }

  function cssPath(el) {
    const parts = [];
    for (
      let n = el;
      n && n.nodeType === 1 && parts.length < 6;
      n = n.parentElement
    ) {
      if (n.id && !/\d{3,}/.test(n.id)) {
        parts.unshift("#" + CSS.escape(n.id));
        break;
      }
      let p = n.tagName.toLowerCase();
      const sib = n.parentElement
        ? [...n.parentElement.children].filter((c) => c.tagName === n.tagName)
        : [];
      if (sib.length > 1) p += `:nth-of-type(${sib.indexOf(n) + 1})`;
      parts.unshift(p);
    }
    return parts.join(" > ");
  }

  // Index of this element among same-role controls in its form: the second fallback on replay.
  function formPosition(el) {
    const scope = el.closest("form") || el.ownerDocument.body;
    const all = [
      ...scope.querySelectorAll("input,select,textarea,button,a[href],[role]"),
    ].filter((n) => role(n) === role(el));
    return { index: all.indexOf(el), of: all.length };
  }

  function describe(el) {
    const name = accessibleName(el);
    const r = el.getBoundingClientRect
      ? el.getBoundingClientRect()
      : { x: 0, y: 0, width: 0, height: 0 };
    return {
      role: role(el),
      name,
      tag: el.tagName.toLowerCase(),
      ...section(el),
      locator: {
        byLabel: name ? { role: role(el), name } : null,
        testId:
          el.getAttribute("data-testid") ||
          el.getAttribute("data-test") ||
          null,
        byFormPosition: formPosition(el),
        css: cssPath(el),
      },
      rect: {
        x: Math.round(r.x),
        y: Math.round(r.y),
        w: Math.round(r.width),
        h: Math.round(r.height),
      },
      needsImage: !name,
    };
  }

  function sentence(step) {
    const t = step.target;
    const what = t.name
      ? `"${t.name}" ${t.role}`
      : `unnamed ${t.role} (see image)`;
    const where = t.form
      ? ` in the ${t.form} form`
      : t.region
        ? ` in ${t.region}`
        : "";
    switch (step.action) {
      case "click":
        return `Click the ${what}${where}`;
      case "type":
        return step.redacted
          ? `Type your private value into the ${what}${where} (not recorded)`
          : `Type "${step.value}" into the ${what}${where}`;
      case "select":
        return `Choose "${step.value}" in the ${what}${where}`;
      case "check":
        return `${step.value ? "Tick" : "Untick"} the ${what}${where}`;
      case "submit":
        return `Submit the ${t.form || "form"}`;
      case "navigate":
        return `Go to ${step.url}`;
      default:
        return `${step.action} ${what}`;
    }
  }

  const api = { isSensitive, accessibleName, role, describe, sentence };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.StickDescribe = api;
})(typeof self !== "undefined" ? self : this);
