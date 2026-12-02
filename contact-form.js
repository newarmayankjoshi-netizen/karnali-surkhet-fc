(() => {
  const form = document.getElementById("club-contact-form");
  const button = form.querySelector('button[type="submit"]');
  const status = document.getElementById("contact-form-status");
  const messages = document.getElementById("contact-form-messages");
  let state = "";

  function updateStatus(nextState) {
    state = nextState;
    const message = state ? messages.querySelector('[data-state="' + state + '"]') : null;
    status.textContent = message ? message.textContent : "";
    status.dataset.state = state;
  }

  document.addEventListener("ksfc:lang-applied", () => updateStatus(state));
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled) return;
    const submission = Object.fromEntries(new FormData(form));
    button.disabled = true;
    form.setAttribute("aria-busy", "true");
    updateStatus("sending");

    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(submission),
      });
      if (!response.ok || (await response.json()).sent !== true) {
        updateStatus(response.status === 429 ? "limited" : "error");
        return;
      }
      form.reset();
      updateStatus("sent");
    } catch {
      updateStatus("error");
    } finally {
      button.disabled = false;
      form.removeAttribute("aria-busy");
    }
  });

  button.disabled = false;
})();
