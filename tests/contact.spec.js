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

// Layout of the "Club administration" card (5 Dec 2026). Above 900px it is a
// full-width row: email | social links | "Email the club" button on the right.
// At 900px and below it stacks above the "Send us a message" form.
test.describe("club administration card layout", () => {
  const ADMIN = "admin@karnalisurkhetfc.com";

  async function layout(page) {
    const card = page.locator("main .contact-single > article.card");
    await expect(card.locator(`a[href="mailto:${ADMIN}"]`, { hasText: ADMIN })).toBeVisible();
    await expect(card.locator("a.contact-action")).toBeVisible();
    return card.evaluate(el => {
      const box = e => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
      const cs = getComputedStyle(el);
      const kids = [...el.children];
      return {
        viewport: document.documentElement.clientWidth,
        pageWidth: document.documentElement.scrollWidth,
        card: box(el),
        padLeft: parseFloat(cs.paddingLeft),
        padRight: parseFloat(cs.paddingRight),
        form: box(document.querySelector("main .contact-form-card")),
        emailLabel: box(kids[2]),
        email: box(kids[3].querySelector("a")),
        socialLabel: box(kids[4]),
        social: box(kids[5]),
        socialLinks: [...kids[5].querySelectorAll("a.social-link")].map(box),
        button: box(el.querySelector("a.contact-action")),
        overflowing: kids.flatMap(k => [k, ...k.querySelectorAll("*")])
          .filter(k => !k.closest(".sr-only") && k.scrollWidth > k.clientWidth + 1 && getComputedStyle(k).overflowX !== "visible")
          .map(k => k.tagName + "." + k.className),
      };
    });
  }
  const overlaps = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const inside = (r, c) => r.left >= c.left - 1 && r.right <= c.right + 1;

  for (const lang of ["en", "ne"]) {
    test(`on wide screens the card is as wide as the form, with email, social links and button side by side (${lang})`, async ({ page }) => {
      test.skip(page.viewportSize().width <= 900, "wide-screen layout only");
      if (lang === "ne") await open(page, "contact.html", "ne");
      const l = await layout(page);
      // As wide as the form card below it (no empty space on the right).
      expect(Math.abs(l.card.width - l.form.width)).toBeLessThanOrEqual(2);
      expect(Math.abs(l.card.left - l.form.left)).toBeLessThanOrEqual(2);
      expect(l.card.top).toBeLessThan(l.form.top);
      // Three columns in one row: email | social links | button.
      const emailCol = { left: Math.min(l.emailLabel.left, l.email.left), right: Math.max(l.email.right, l.emailLabel.left) };
      const socialRight = Math.max(...l.socialLinks.map(r => r.right));
      expect(l.email.right).toBeLessThanOrEqual(l.socialLabel.left);
      expect(l.email.right).toBeLessThanOrEqual(Math.min(...l.socialLinks.map(r => r.left)));
      expect(socialRight).toBeLessThanOrEqual(l.button.left);
      expect(emailCol.left).toBeLessThan(l.socialLabel.left);
      expect(Math.abs(l.emailLabel.top - l.socialLabel.top)).toBeLessThanOrEqual(2);
      expect(Math.abs(l.email.top - l.social.top)).toBeLessThanOrEqual(12);
      // The button sits at the right edge, vertically centred on the two rows.
      expect(Math.abs(l.card.right - l.padRight - l.button.right)).toBeLessThanOrEqual(2);
      const rowsTop = Math.min(l.emailLabel.top, l.socialLabel.top);
      const rowsBottom = Math.max(l.email.bottom, l.social.bottom);
      expect(Math.abs((l.button.top + l.button.bottom) / 2 - (rowsTop + rowsBottom) / 2)).toBeLessThanOrEqual(12);
      // Nothing overlaps, nothing is cut off.
      const parts = [l.emailLabel, l.email, l.socialLabel, ...l.socialLinks, l.button];
      for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++)
        if (!(i === 0 && j === 1) && !(i === 2 && j > 2 && j < parts.length - 1)) expect(overlaps(parts[i], parts[j]), `parts ${i} and ${j} overlap`).toBe(false);
      for (const r of parts) expect(inside(r, l.card)).toBe(true);
      expect(l.overflowing).toEqual([]);
    });

    test(`at 900px and below the card stays stacked above the form, without sideways scrolling (${lang})`, async ({ page }, testInfo) => {
      const wide = page.viewportSize().width > 900;
      test.skip(wide && testInfo.project.name !== "desktop-chrome", "narrow layout: checked on phones/tablet, and on desktop Chrome at exactly 900px");
      if (wide) await page.setViewportSize({ width: 900, height: 900 });
      await open(page, "contact.html", lang);
      const l = await layout(page);
      expect(l.pageWidth).toBeLessThanOrEqual(l.viewport);
      expect(l.card.right).toBeLessThanOrEqual(l.viewport + 1);
      expect(l.card.bottom).toBeLessThanOrEqual(l.form.top);
      // Stacked: email, then social media, then the button.
      expect(l.socialLabel.top).toBeGreaterThanOrEqual(l.email.bottom - 1);
      for (const r of l.socialLinks) expect(r.top).toBeGreaterThanOrEqual(l.socialLabel.bottom - 1);
      expect(l.button.top).toBeGreaterThanOrEqual(Math.max(...l.socialLinks.map(r => r.bottom)) - 1);
      // All start at the card's left edge (one column).
      for (const r of [l.emailLabel, l.email, l.socialLabel, l.socialLinks[0], l.button])
        expect(Math.abs(r.left - (l.card.left + l.padLeft))).toBeLessThanOrEqual(2);
      for (const r of [l.emailLabel, l.email, l.socialLabel, ...l.socialLinks, l.button]) expect(inside(r, l.card)).toBe(true);
      expect(l.overflowing).toEqual([]);
    });
  }
});
