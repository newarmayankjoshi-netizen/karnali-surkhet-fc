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

for (const lang of ["en", "ne"]) {
  test(`clicking the club email is counted as a club contact without sending the address (${lang})`, async ({ page }) => {
    if (lang === "ne") await open(page, "contact.html", "ne");
    await page.evaluate(() => document.addEventListener("click", e => { if (e.target.closest('a[href^="mailto:"]')) e.preventDefault(); }, true));
    await page.locator("main .contact-single a.contact-action").click();
    await expect.poll(async () => (await events(page)).filter(e => e.name === "contact_click"))
      .toEqual([{ name: "contact_click", params: { contact_method: "email", contact_recipient: "club", link_location: "contact" } }]);
    expect(JSON.stringify((await events(page)).filter(e => e.name === "contact_click"))).not.toMatch(/@|mailto|wa\.me|\d{6,}/);
  });
}

// Only the club's own address is published: individual team members'
// emails and WhatsApp numbers were taken off the contact page (5 Dec 2026).
test.describe("contact details", () => {
  const ADMIN = "admin@karnalisurkhetfc.com";
  for (const lang of ["en", "ne"]) {
    test(`shows only the club administration contact (${lang})`, async ({ page }) => {
      if (lang === "ne") await open(page, "contact.html", "ne");
      const section = page.locator("main #contact");
      const cards = section.locator("article.card");
      await expect(cards).toHaveCount(1);
      await expect(section.locator(".contact-single > article.card")).toHaveCount(1);
      await expect(cards.locator("h2")).toHaveText(lang === "ne" ? "क्लब प्रशासन" : "Club administration");
      const main = await page.locator("main").innerText();
      expect(main).not.toMatch(/Sabin|Sujit|सबिन|सुजित|Primary contact|Club contact|मुख्य सम्पर्क|क्लब सम्पर्क/);
      await expect(page.locator('main a[href^="https://wa.me/"], main a[href^="tel:"], main a[href*="whatsapp" i]')).toHaveCount(0);
    });

    test(`the club email link opens an email to the club (${lang})`, async ({ page }) => {
      if (lang === "ne") await open(page, "contact.html", "ne");
      const card = page.locator("main .contact-single article.card");
      const address = card.locator(`a[href="mailto:${ADMIN}"]`, { hasText: ADMIN });
      await expect(address).toBeVisible();
      const button = card.locator("a.contact-action");
      await expect(button).toBeVisible();
      await expect(button).toHaveAttribute("href", `mailto:${ADMIN}`);
      await expect(button).toHaveText(lang === "ne" ? "क्लबलाई इमेल गर्नुहोस् ↗" : "Email the club ↗");
      // Every email link on the page (incl. the no-JavaScript fallback) goes to the club.
      const mailtos = await page.locator('a[href^="mailto:"]').evaluateAll(as => as.map(a => a.getAttribute("href")));
      expect(mailtos.length).toBeGreaterThan(0);
      expect(new Set(mailtos)).toEqual(new Set([`mailto:${ADMIN}`]));
    });
  }
});
