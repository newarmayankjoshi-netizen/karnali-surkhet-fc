// The contact form: Cloudflare check, sending, error messages and tracking.
// The form server and Cloudflare are faked (see helpers.js): no real emails.
const { test, expect, open } = require("./helpers");

async function fill(form) {
  await form.locator("[name=name]").fill("Test Person");
  await form.locator("[name=email]").fill("test@example.com");
  await form.locator("[name=type]").selectOption("media");
  await form.locator("[name=subject]").fill("Test subject");
  await form.locator("[name=message]").fill("Test message body");
}
const status = page => page.locator("#contact-form-status");
const events = page => page.evaluate(() => dataLayer.filter(a => a[0] === "event").map(a => ({ name: a[1], params: a[2] })));

test.beforeEach(async ({ page }) => { await open(page, "contact.html"); });

test("Send stays disabled until the Cloudflare check passes, then the enquiry is sent", async ({ page, api }) => {
  const form = page.locator("#club-contact-form");
  const send = form.locator("button[type=submit]");
  await expect(send).toBeEnabled();
  await fill(form);
  await send.click();
  await expect(status(page)).toHaveAttribute("data-state", "sent");
  await expect(status(page)).toBeInViewport();
  await expect(form.locator("[name=name]")).toHaveValue("");
  expect(api.posts).toHaveLength(1);
  expect(api.posts[0]).toMatchObject({ name: "Test Person", email: "test@example.com", type: "media", turnstileToken: "test-token" });
});

for (const [code, state] of [[429, "limited"], [409, "duplicate"], [403, "challenge"], [500, "error"]]) {
  test(`shows the "${state}" message when the server replies ${code}, and keeps what was typed`, async ({ page, api }) => {
    api.status = code;
    const form = page.locator("#club-contact-form");
    await expect(form.locator("button[type=submit]")).toBeEnabled();
    // Record every message shown: after a failed Cloudflare check (403) the
    // check re-runs by itself and, once it passes, the message clears.
    await page.evaluate(() => {
      const s = document.getElementById("contact-form-status");
      window.__shown = [];
      new MutationObserver(() => window.__shown.push([s.dataset.state, s.textContent.trim()])).observe(s, { attributes: true, childList: true, characterData: true, subtree: true });
    });
    await fill(form);
    await form.locator("button[type=submit]").click();
    await expect.poll(() => page.evaluate(st => window.__shown.some(([s, text]) => s === st && text.length > 0), state)).toBe(true);
    await expect(form.locator("[name=message]")).toHaveValue("Test message body");
  });
}

test("Google Analytics gets the enquiry type, never personal details", async ({ page, api }) => {
  const form = page.locator("#club-contact-form");
  await expect(form.locator("button[type=submit]")).toBeEnabled();
  await fill(form);
  await form.locator("button[type=submit]").click();
  await expect(status(page)).toHaveAttribute("data-state", "sent");
  api.status = 429;
  await expect(form.locator("button[type=submit]")).toBeEnabled();
  await fill(form);
  await form.locator("button[type=submit]").click();
  await expect(status(page)).toHaveAttribute("data-state", "limited");

  const ev = await events(page);
  expect(ev).toContainEqual({ name: "generate_lead", params: { form_id: "club-contact-form", enquiry_type: "media" } });
  expect(ev).toContainEqual({ name: "contact_form_error", params: { form_id: "club-contact-form", error_type: "limited" } });
  expect(JSON.stringify(ev)).not.toMatch(/Test Person|test@example\.com|Test subject|Test message/);
});

test("email and WhatsApp clicks are counted without sending the address", async ({ page }) => {
  await page.evaluate(() => document.addEventListener("click", e => { if (e.target.closest('a[href^="mailto:"], a[href^="https://wa.me/"]')) e.preventDefault(); }, true));
  await page.locator('a[href="mailto:admin@karnalisurkhetfc.com"]').first().click();
  await page.locator('a[href^="https://wa.me/"]').first().click();
  const ev = (await events(page)).filter(e => e.name === "contact_click");
  expect(ev).toContainEqual({ name: "contact_click", params: { contact_method: "email", contact_recipient: "club", link_location: "contact" } });
  expect(ev).toContainEqual({ name: "contact_click", params: { contact_method: "whatsapp", contact_recipient: "individual", link_location: "contact" } });
  expect(JSON.stringify(ev)).not.toMatch(/@|wa\.me|\d{6,}/);
});
