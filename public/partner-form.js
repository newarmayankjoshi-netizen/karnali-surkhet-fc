(() => {
  const form = document.getElementById("partner-enquiry-form");
  if (!form) return;
  const button = form.querySelector('button[type="submit"]');
  const country = document.getElementById("partner-country");
  const budgets = [...form.querySelectorAll(".partner-budget")];
  const widget = document.getElementById("partner-verification");
  const status = document.getElementById("partner-form-status");
  const messages = document.getElementById("partner-form-messages");
  let state = "";
  let token = "";
  let sending = false;
  let widgetId;

  // Nepal sees budgets in NPR, Australia in AUD, everywhere else in USD.
  // Each currency has its own list in the page (so lang.js can translate it);
  // only the visible list is enabled and sent.
  function currencyFor(code) {
    if (code === "NP") return "NPR";
    if (code === "AU") return "AUD";
    return "USD";
  }

  function syncBudget() {
    const currency = currencyFor(country.value);
    budgets.forEach(label => {
      const on = label.dataset.currency === currency;
      const select = label.querySelector("select");
      if (!on && !select.disabled) select.value = "tbd";
      label.hidden = !on;
      select.disabled = !on;
    });
  }

  // Never send names, company, email, phone or messages to Google Analytics.
  function track(name, params) {
    if (typeof window.gtag === "function") window.gtag("event", name, params);
  }

  function market(code) {
    if (code === "NP") return "nepal";
    if (code === "AU") return "australia";
    return "international";
  }

  function updateStatus(nextState) {
    state = nextState;
    const message = state ? messages.querySelector('[data-state="' + state + '"]') : null;
    status.textContent = message ? message.textContent : "";
    status.dataset.state = state;
  }

  function revealStatus() {
    if (!status.scrollIntoView || !status.getBoundingClientRect || !form.getBoundingClientRect) return;
    const box = status.getBoundingClientRect();
    const formBox = form.getBoundingClientRect();
    const hidden = box.bottom > window.innerHeight || box.top < 0;
    const formOnScreen = formBox.bottom > 0 && formBox.top < window.innerHeight;
    if (hidden && formOnScreen) status.scrollIntoView({ block: "nearest" });
  }

  function syncButton() {
    button.disabled = sending || !token;
  }

  function loseToken() {
    token = "";
    syncButton();
    if (!sending && ["", "loading", "challenge"].includes(state)) updateStatus("challenge");
  }

  function loadTurnstile() {
    if (window.turnstile) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  async function initVerification() {
    updateStatus("loading");
    try {
      const response = await fetch("/api/contact/config", {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) throw new Error("Turnstile configuration unavailable");
      const { siteKey } = await response.json();
      if (typeof siteKey !== "string" || !siteKey) throw new Error("Missing Turnstile site key");
      await loadTurnstile();
      widgetId = window.turnstile.render(widget, {
        sitekey: siteKey,
        action: "partner_submit",
        theme: "dark",
        size: widget.clientWidth < 300 ? "compact" : "flexible",
        "response-field": false,
        callback(value) {
          token = value;
          syncButton();
          if (!sending && ["loading", "challenge", "unavailable"].includes(state)) updateStatus("");
        },
        "expired-callback": loseToken,
        "timeout-callback": loseToken,
        "error-callback"() {
          loseToken();
          if (!sending && state === "challenge") updateStatus("unavailable");
          return true;
        },
      });
      if (state === "loading") updateStatus("challenge");
    } catch {
      updateStatus("unavailable");
    }
  }

  function readForm() {
    const data = new FormData(form);
    const text = name => String(data.get(name) ?? "");
    return {
      company: text("company"),
      name: text("name"),
      email: text("email"),
      phone: text("phone"),
      country: text("country"),
      industry: text("industry"),
      interest: text("interest"),
      budget: text("budget") || "tbd",
      objectives: text("objectives"),
      prospectus: data.get("prospectus") === "yes",
      consent: data.get("consent") === "yes",
      website: text("website"),
    };
  }

  country.addEventListener("change", syncBudget);
  document.addEventListener("ksfc:lang-applied", () => updateStatus(state));
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled || !token) return;

    const submission = { ...readForm(), turnstileToken: token };
    sending = true;
    token = "";
    syncButton();
    form.setAttribute("aria-busy", "true");
    updateStatus("sending");

    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(submission),
      });
      const result = response.ok ? await response.json() : null;
      if (result?.sent === true) {
        form.reset();
        syncBudget();
        updateStatus(result.acknowledged === true ? "sent" : "sent-only");
        track("generate_lead", {
          form_id: form.id,
          partnership_interest: submission.interest,
          market: market(submission.country),
        });
      } else {
        const statusByCode = { 403: "challenge", 409: "duplicate", 429: "limited" };
        updateStatus(statusByCode[response.status] ?? "error");
        track("contact_form_error", { form_id: form.id, error_type: statusByCode[response.status] ?? "server_error" });
      }
    } catch {
      updateStatus("error");
      track("contact_form_error", { form_id: form.id, error_type: "request_failed" });
    } finally {
      sending = false;
      token = "";
      syncButton();
      form.removeAttribute("aria-busy");
      revealStatus();
      if (window.turnstile && widgetId !== undefined) window.turnstile.reset(widgetId);
    }
  });

  syncBudget();
  initVerification();
})();
