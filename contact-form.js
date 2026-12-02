(() => {
  const form = document.getElementById("club-contact-form");
  const button = form.querySelector('button[type="submit"]');
  const widget = document.getElementById("contact-verification");
  const status = document.getElementById("contact-form-status");
  const messages = document.getElementById("contact-form-messages");
  let state = "";
  let token = "";
  let sending = false;
  let widgetId;

  // Send an event to Google Analytics (prefs.js, loaded in <head>, defines gtag). If an ad
  // blocker stops GA loading, the event is queued and never sent; that's fine.
  // Never include name, email, subject or message: GA forbids personal data.
  function track(name, params) {
    if (typeof window.gtag === "function") window.gtag("event", name, params);
  }

  function updateStatus(nextState) {
    state = nextState;
    const message = state ? messages.querySelector('[data-state="' + state + '"]') : null;
    status.textContent = message ? message.textContent : "";
    status.dataset.state = state;
  }

  // The result appears below the send button, which can be at the very bottom
  // of the screen. Bring it into view, but only if it's hidden and the visitor
  // is still looking at the form (not if they've scrolled elsewhere meanwhile).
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
        action: "contact_submit",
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

  document.addEventListener("ksfc:lang-applied", () => updateStatus(state));
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled || !token) return;

    const submission = { ...Object.fromEntries(new FormData(form)), turnstileToken: token };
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
      if (response.ok && (await response.json()).sent === true) {
        form.reset();
        updateStatus("sent");
        track("generate_lead", { form_id: form.id, enquiry_type: submission.type || "unknown" });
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
      window.turnstile.reset(widgetId);
    }
  });

  initVerification();
})();
