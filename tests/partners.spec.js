// "Become a partner": the partner page, its enquiry form, the gold nav button
// on every page and the homepage partner section (added 6 Dec 2026).
// The form server and Cloudflare are faked (see helpers.js): no real emails.
const fs = require("fs");
const path = require("path");
const { test, expect, PAGES, open, isDesktopChrome } = require("./helpers");

const NE = {
  becomePartner: "साझेदार बन्नुहोस्",
};

const form = page => page.locator("#partner-enquiry-form");
const status = page => page.locator("#partner-form-status");
const submit = page => form(page).locator("button[type=submit]");
const events = page => page.evaluate(() => dataLayer.filter(a => a[0] === "event").map(a => ({ name: a[1], params: a[2] })));

const PERSON = {
  company: "Test Trading Pvt Ltd",
  name: "Test Sponsor",
  email: "sponsor@example.com",
  phone: "+61 400 111 222",
  industry: "Test Industry",
  objectives: "Test objectives about reaching supporters",
};

async function fill(page, { country, interest, budget, prospectus = false, consent = true, industry = true, objectives = true } = {}) {
  const f = form(page);
  await f.locator("[name=company]").fill(PERSON.company);
  await f.locator("[name=name]").fill(PERSON.name);
  await f.locator("[name=email]").fill(PERSON.email);
  await f.locator("[name=phone]").fill(PERSON.phone);
  if (country) await f.locator("#partner-country").selectOption(country);
  if (industry) await f.locator("[name=industry]").fill(PERSON.industry);
  if (interest) await f.locator("[name=interest]").selectOption(interest);
  if (budget) await f.locator("select[name=budget]:enabled").selectOption(budget);
  if (objectives) await f.locator("[name=objectives]").fill(PERSON.objectives);
  if (prospectus) await f.locator("[name=prospectus]").check();
  if (consent) await f.locator("[name=consent]").check();
}

// Record every message shown: after a failed Cloudflare check (403) the
// check re-runs by itself and, once it passes, the message clears.
async function recordMessages(page) {
  await page.evaluate(() => {
    const s = document.getElementById("partner-form-status");
    window.__shown = [];
    new MutationObserver(() => window.__shown.push([s.dataset.state, s.textContent.trim()])).observe(s, { attributes: true, childList: true, characterData: true, subtree: true });
  });
}
const shown = (page, state) => page.evaluate(st => window.__shown.filter(([s, text]) => s === st && text.length > 0).map(([, text]) => text), state);

// ---- The page ------------------------------------------------------------------------------

test.describe("partner page", () => {
  for (const lang of ["en", "ne"]) {
    test(`shows the hero, the six partnership types and the enquiry form (${lang})`, async ({ page }) => {
      await open(page, "partners.html", lang);
      await expect(page.locator("body")).toHaveClass(/page-partners/);
      const hero = page.locator("main #partners");
      await expect(hero.locator("h1")).toBeVisible();
      await expect(hero.locator(".label").first()).toHaveText(lang === "ne" ? "संस्थापक साझेदारी कार्यक्रम" : "Founding Partnership Programme");
      const cta = hero.locator('a.btn[href="#partner-enquiry"]');
      await expect(cta).toHaveText(lang === "ne" ? NE.becomePartner + " →" : "Become a partner →");
      await expect(hero.locator(".partner-pillars article.card")).toHaveCount(3);

      const tiers = page.locator("main #partnerships .partner-tier");
      await expect(tiers).toHaveText(lang === "ne"
        ? ["मुख्य प्रायोजक", "सह प्रायोजक", "प्रिमियम प्रायोजक", "आधिकारिक प्रायोजक", "सहयोगी प्रायोजक"]
        : ["Title Sponsor", "Co-Sponsor", "Premium Sponsor", "Official Sponsor", "Associate Sponsor"]);
      await expect(page.locator(".partner-tier-list")).not.toContainText(/NPR|रु\./);
      await expect(tiers.locator("h3")).toHaveCount(5);
      await expect(page.locator("main #partnerships .partner-small")).toContainText(lang === "ne" ? "नेपाल फुटबल लिग" : "Nepal Football League commercial rights");
      await expect(page.locator('main #partnerships .partner-band a[href="#partner-enquiry"]')).toHaveText(lang === "ne" ? "साझेदारी प्रस्ताव माग्नुहोस्" : "Request a partnership proposal");

      await expect(page.locator("main #partner-enquiry #partner-enquiry-form")).toBeVisible();
      await expect(page.locator('select[name="interest"] option')).toHaveText(lang === "ne"
        ? ["अहिले निश्चित छैन", "मुख्य प्रायोजक", "सह प्रायोजक", "प्रिमियम प्रायोजक", "आधिकारिक प्रायोजक", "सहयोगी प्रायोजक"]
        : ["Not sure yet", "Title Sponsor", "Co-Sponsor", "Premium Sponsor", "Official Sponsor", "Associate Sponsor"]);
      await expect(form(page)).toHaveAttribute("action", "/api/partner");
      await expect(page).toHaveTitle(lang === "ne" ? "साझेदार बन्नुहोस् | सुर्खेत कर्णाली एफसी" : "Become a Partner | Surkhet Karnali FC");
    });
  }

  test("without JavaScript the page points to the Contact page, and it has no email links at all", () => {
    // The partner page never publishes an email address: sponsors use the form, or the Contact page without JavaScript.
    const raw = fs.readFileSync(path.join(__dirname, "..", "public", "partners.html"), "utf8");
    expect(raw, "partners.html: mailto: link or text").not.toMatch(/mailto:/i);
    expect(raw, "partners.html: reversed (hidden) mailto:").not.toMatch(/:otliam/i);
    const noscripts = [...raw.matchAll(/<noscript>([\s\S]*?)<\/noscript>/gi)].map(m => m[1]);
    expect(noscripts).toHaveLength(1);
    expect(noscripts[0]).toContain("This form needs JavaScript. You can also reach the club through the");
    expect([...noscripts[0].matchAll(/href="([^"]*)"/g)].map(m => m[1])).toEqual(["contact.html"]);
  });

  test("the hero button jumps to the enquiry form", async ({ page }) => {
    await open(page, "partners.html");
    await page.locator('main #partners a[href="#partner-enquiry"]').click();
    await expect(page).toHaveURL(/#partner-enquiry$/);
    await expect(form(page).locator("[name=company]")).toBeInViewport();
  });

  test("everything a visitor can read is translated into Nepali (incl. form options and messages)", async ({ page }) => {
    await open(page, "partners.html", "ne");
    await expect(status(page)).not.toHaveAttribute("data-state", "loading");
    const english = await page.evaluate(() => {
      // Currency codes stay in Latin letters; the test Cloudflare stand-in is not site text.
      const allowed = /\b(AUD|USD|NPR|FC)\b|\[test Cloudflare check\]/g;
      const texts = [];
      // Everything in <main>, incl. hidden status messages and every option in the lists.
      // Not checked: the spam-bot trap field (never shown) and the shared header/footer
      // (the partner links there are checked below).
      const main = document.querySelector("main");
      const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const el = walker.currentNode.parentElement;
        if (!el || el.closest("script, style, noscript") || el.closest("div[hidden]")?.querySelector("input[name=website]")) continue;
        texts.push(walker.currentNode.textContent);
      }
      for (const el of main.querySelectorAll("[placeholder], [aria-label], img[alt]")) texts.push(el.getAttribute("placeholder") || el.getAttribute("aria-label") || el.getAttribute("alt") || "");
      return texts.map(t => t.trim()).filter(t => /[A-Za-z]{3,}/.test(t.replace(allowed, "")));
    });
    expect(english).toEqual([]);
    await expect(page.locator("#links a.nav-partner")).toHaveText(NE.becomePartner);
    await expect(page.locator("footer a[href='partners.html']")).toHaveText(NE.becomePartner);
  });

  test("the form fits the screen on phones without sideways scrolling (English and Nepali)", async ({ page }, testInfo) => {
    test.skip(page.viewportSize().width > 820, "phones and tablet");
    for (const lang of ["en", "ne"]) {
      await open(page, "partners.html", lang);
      await form(page).locator("#partner-country").selectOption("AE");
      const r = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        width: document.documentElement.clientWidth,
        outside: [...document.querySelectorAll("main #partner-enquiry-form *, main .partner-tier, main .partner-pillars .card, main .partner-band")]
          .filter(e => e.getClientRects().length && e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
          .map(e => e.tagName + "." + e.className),
      }));
      expect(r.scroll, `${lang}: page is wider than the screen`).toBeLessThanOrEqual(r.width + 1);
      expect(r.outside, lang).toEqual([]);
    }
  });
});

// ---- Budget list follows the country ---------------------------------------------------------

test.describe("budget follows the country", () => {
  async function budgetState(page) {
    return form(page).evaluate(f => [...f.querySelectorAll(".partner-budget")].map(l => ({
      currency: l.dataset.currency, visible: !l.hidden && l.getClientRects().length > 0,
      enabled: !l.querySelector("select").disabled, value: l.querySelector("select").value,
    })));
  }
  const visibleCurrency = async page => (await budgetState(page)).filter(b => b.visible).map(b => b.currency);
  const enabledCurrency = async page => (await budgetState(page)).filter(b => b.enabled).map(b => b.currency);

  for (const lang of ["en", "ne"]) {
    test(`Nepal shows rupees, Australia dollars (AUD), everywhere else US dollars, one list at a time (${lang})`, async ({ page }) => {
      await open(page, "partners.html", lang);
      const country = form(page).locator("#partner-country");
      await expect(country).toHaveValue("NP");
      for (const [code, currency] of [["NP", "NPR"], ["AU", "AUD"], ["US", "USD"], ["GB", "USD"], ["IN", "USD"], ["OTHER", "USD"], ["NP", "NPR"]]) {
        await country.selectOption(code);
        expect(await visibleCurrency(page), code).toEqual([currency]);
        expect(await enabledCurrency(page), code).toEqual([currency]);
        await expect(form(page).locator("select[name=budget]:enabled")).toHaveCount(1);
      }
      // The lists show amounts in the right currency (Nepali shows rupees as रु.).
      await country.selectOption("NP");
      await expect(form(page).locator("select[name=budget]:enabled option[value=band1]")).toHaveText(lang === "ne" ? "रु. ५ लाखसम्म" : "Up to NPR 5 lakh");
      await country.selectOption("AU");
      await expect(form(page).locator("select[name=budget]:enabled option[value=band1]")).toHaveText(lang === "ne" ? "AUD ५,००० सम्म" : "Up to AUD 5,000");
      await country.selectOption("US");
      await expect(form(page).locator("select[name=budget]:enabled option[value=band1]")).toHaveText(lang === "ne" ? "USD ३,००० सम्म" : "Up to USD 3,000");
    });
  }

  test("a budget choice goes back to \"To be discussed\" when the currency changes, and stays when it doesn't", async ({ page }) => {
    await open(page, "partners.html");
    const country = form(page).locator("#partner-country");
    const budget = form(page).locator("select[name=budget]:enabled");
    await budget.selectOption("band3");
    await country.selectOption("AU");
    expect((await budgetState(page)).map(b => b.value)).toEqual(["tbd", "tbd", "tbd"]);
    await budget.selectOption("band2");
    await country.selectOption("NP");
    await expect(budget).toHaveValue("tbd");
    await country.selectOption("US");
    await budget.selectOption("band4");
    await country.selectOption("GB");
    await expect(budget, "US and UK both use USD, so the choice is kept").toHaveValue("band4");
    await country.selectOption("OTHER");
    await expect(budget).toHaveValue("band4");
    await country.selectOption("AU");
    await expect(budget).toHaveValue("tbd");
  });
});

// ---- Sending -------------------------------------------------------------------------------

test.describe("sending a partnership enquiry", () => {
  test("Submit waits for the Cloudflare check, then sends exactly the form's details", async ({ page, api }) => {
    await open(page, "partners.html");
    await expect(submit(page)).toBeEnabled();
    await fill(page, { country: "AU", interest: "premium-sponsor", budget: "band2", prospectus: true });
    await submit(page).click();
    await expect(status(page)).toHaveAttribute("data-state", "sent");
    expect(api.partnerPosts).toEqual([{
      company: PERSON.company, name: PERSON.name, email: PERSON.email, phone: PERSON.phone,
      country: "AU", industry: PERSON.industry, interest: "premium-sponsor", budget: "band2",
      objectives: PERSON.objectives, prospectus: true, consent: true, website: "", turnstileToken: "test-token",
    }]);
    expect(api.posts, "nothing goes to the contact form API").toEqual([]);
    // The form is cleared and back to its defaults.
    await expect(form(page).locator("[name=company]")).toHaveValue("");
    await expect(form(page).locator("#partner-country")).toHaveValue("NP");
    await expect(form(page).locator("select[name=budget]:enabled")).toHaveValue("tbd");
    await expect(form(page).locator("[name=consent]")).not.toBeChecked();
  });

  test("the defaults are sent when only the required fields are filled in", async ({ page, api }) => {
    await open(page, "partners.html");
    await expect(submit(page)).toBeEnabled();
    await fill(page, { industry: false, objectives: false });
    await submit(page).click();
    await expect(status(page)).toHaveAttribute("data-state", "sent");
    expect(api.partnerPosts).toEqual([{
      company: PERSON.company, name: PERSON.name, email: PERSON.email, phone: PERSON.phone,
      country: "NP", industry: "", interest: "unsure", budget: "tbd",
      objectives: "", prospectus: false, consent: true, website: "", turnstileToken: "test-token",
    }]);
  });

  for (const lang of ["en", "ne"]) {
    test(`shows the sent message, or "sent" without the confirmation email if that failed (${lang})`, async ({ page, api }) => {
      await open(page, "partners.html", lang);
      for (const [acknowledged, state, en, ne] of [
        [true, "sent", "we have emailed you a confirmation", "पुष्टि"],
        [false, "sent-only", "Our commercial team will be in touch", "व्यावसायिक टोली"],
      ]) {
        api.partnerAcknowledged = acknowledged;
        await expect(submit(page)).toBeEnabled();
        await fill(page);
        await submit(page).click();
        await expect(status(page)).toHaveAttribute("data-state", state);
        await expect(status(page)).toContainText(lang === "ne" ? ne : en);
        await expect(status(page)).toBeInViewport();
      }
      if (lang === "ne") await expect(status(page)).not.toContainText(/[A-Za-z]{3,}/);
    });

    for (const [code, state, en, ne] of [
      [409, "duplicate", "submitted recently", "हालै"],
      [429, "limited", "10 minutes", "१०"],
      [500, "error", "couldn’t send", "सकिएन"],
      [403, "challenge", "spam check", ""],
    ]) {
      test(`shows the "${state}" message when the server replies ${code}, and keeps what was typed (${lang})`, async ({ page, api }) => {
        api.partnerStatus = code;
        await open(page, "partners.html", lang);
        await expect(submit(page)).toBeEnabled();
        await recordMessages(page);
        await fill(page, { country: "US", budget: "band1" });
        await submit(page).click();
        await expect.poll(async () => (await shown(page, state)).length).toBeGreaterThan(0);
        const text = (await shown(page, state))[0];
        if (lang === "ne") {
          expect(text, "message is in Nepali").not.toMatch(/[A-Za-z]{3,}/);
          if (ne) expect(text).toContain(ne);
        } else expect(text).toContain(en);
        await expect(form(page).locator("[name=company]")).toHaveValue(PERSON.company);
        await expect(form(page).locator("select[name=budget]:enabled")).toHaveValue("band1");
        expect(api.partnerPosts).toHaveLength(1);
      });
    }
  }

  test("is not sent without agreeing to be contacted", async ({ page, api }) => {
    await open(page, "partners.html");
    await expect(submit(page)).toBeEnabled();
    await fill(page, { consent: false });
    const consent = form(page).locator("[name=consent]");
    await expect(consent).toHaveAttribute("required", "");
    await submit(page).click();
    expect(await consent.evaluate(c => c.validity.valueMissing)).toBe(true);
    await expect(status(page)).not.toHaveAttribute("data-state", "sending");
    expect(api.partnerPosts).toEqual([]);
    // Ticking the box lets it through.
    await consent.check();
    await submit(page).click();
    await expect(status(page)).toHaveAttribute("data-state", "sent");
    expect(api.partnerPosts).toHaveLength(1);
  });

  test("is not sent with a required field missing or an invalid email address", async ({ page, api }) => {
    await open(page, "partners.html");
    await expect(submit(page)).toBeEnabled();
    for (const field of ["company", "name", "email", "phone"]) {
      await expect(form(page).locator(`[name=${field}]`), field).toHaveAttribute("required", "");
    }
    await fill(page);
    await form(page).locator("[name=company]").fill("");
    await submit(page).click();
    await form(page).locator("[name=company]").fill(PERSON.company);
    await form(page).locator("[name=email]").fill("not-an-email");
    await submit(page).click();
    expect(await form(page).locator("[name=email]").evaluate(e => e.validity.typeMismatch)).toBe(true);
    expect(api.partnerPosts).toEqual([]);
  });

  test("Google Analytics gets the partnership type and market, never personal details", async ({ page, api }) => {
    await open(page, "partners.html");
    for (const [country, interest, market] of [["NP", "title-sponsor", "nepal"], ["AU", "co-sponsor", "australia"], ["GB", "associate-sponsor", "international"]]) {
      await expect(submit(page)).toBeEnabled();
      await fill(page, { country, interest, budget: "band2", prospectus: true });
      await submit(page).click();
      await expect(status(page)).toHaveAttribute("data-state", "sent");
      await expect.poll(async () => (await events(page)).filter(e => e.name === "generate_lead").at(-1))
        .toEqual({ name: "generate_lead", params: { form_id: "partner-enquiry-form", partnership_interest: interest, market } });
    }
    api.partnerStatus = 429;
    await expect(submit(page)).toBeEnabled();
    await fill(page);
    await submit(page).click();
    await expect(status(page)).toHaveAttribute("data-state", "limited");
    const ev = await events(page);
    expect(ev).toContainEqual({ name: "contact_form_error", params: { form_id: "partner-enquiry-form", error_type: "limited" } });
    const sent = JSON.stringify(ev);
    for (const value of [...Object.values(PERSON), "example.com", "400 111", "band2"]) expect(sent).not.toContain(value);
    expect(sent).not.toMatch(/@|\d{6,}/);
  });
});

// ---- Navigation and footer -------------------------------------------------------------------

test.describe("Become a partner link in the header and footer", () => {
  for (const file of PAGES) {
    test(`${file}: the header has a gold Become a partner button after Owners${file === "404.html" ? "" : ", and the footer links to the partner page"}`, async ({ page }, testInfo) => {
      test.skip(!isDesktopChrome(testInfo) && !/iphone/.test(testInfo.project.name), "run on desktop Chrome and iPhone");
      await open(page, file);
      const nav = page.locator("#links a");
      const names = (await nav.allTextContents()).map(t => t.trim());
      expect(names.filter(n => n === "Become a partner")).toHaveLength(1);
      expect(names.indexOf("Become a partner")).toBe(names.indexOf("Owners") + 1);
      const link = page.locator("#links a.nav-partner");
      await expect(link).toHaveCount(1);
      await expect(link).toHaveText("Become a partner");
      expect(await link.evaluate(a => new URL(a.getAttribute("href"), location.href).pathname)).toBe("/partners.html");
      if (file === "404.html" || file.startsWith("news/")) await expect(link).toHaveAttribute("href", "/partners.html");
      if (file === "partners.html") {
        await expect(link).toHaveAttribute("aria-current", "page");
        await expect(page.locator('#links a[aria-current="page"]')).toHaveCount(1);
      } else await expect(link).not.toHaveAttribute("aria-current", "page");
      if (file !== "404.html") {
        const explore = page.locator("footer .foot > div").filter({ has: page.getByRole("heading", { name: "Explore the club", exact: true }) });
        const foot = explore.getByRole("link", { name: "Become a partner", exact: true });
        await expect(foot).toBeVisible();
        expect(await foot.evaluate(a => new URL(a.getAttribute("href"), location.href).pathname)).toBe("/partners.html");
      }
    });
  }

  test("the link is translated in Nepali in the header and footer (no longer removed as a paused page)", async ({ page }) => {
    await open(page, "index.html", "ne");
    await expect(page.locator("#links a.nav-partner")).toHaveText(NE.becomePartner);
    await expect(page.locator("footer a", { hasText: new RegExp(`^${NE.becomePartner}$`) })).toHaveCount(1);
  });

  test("the header button opens the partner page, also from a deep 404 page", async ({ page }) => {
    const res = await page.goto("/news/2026/does-not-exist");
    expect(res.status()).toBe(404);
    const menu = page.locator("#menu");
    if (await menu.isVisible()) await menu.click();
    await page.locator("#links a.nav-partner").click();
    await expect(page).toHaveURL(/\/partners\.html$/);
    await expect(form(page)).toBeVisible();
  });

  for (const lang of ["en", "ne"]) {
    test(`between 1241 and 1300px wide the desktop menu fits on one row, clear of the language button (${lang})`, async ({ page }, testInfo) => {
      test.skip(!isDesktopChrome(testInfo) && testInfo.project.name !== "desktop-safari", "desktop browsers only");
      for (const width of [1241, 1260, 1280, 1300]) {
        await page.setViewportSize({ width, height: 800 });
        for (const file of ["index.html", "partners.html"]) {
          await open(page, file, lang);
          const where = `${file} at ${width}px (${lang})`;
          await expect(page.locator("#menu"), where).toBeHidden();
          await expect(page.locator("#links a.nav-partner"), where).toBeVisible();
          const r = await page.evaluate(() => {
            const box = e => e.getBoundingClientRect();
            const links = [...document.querySelectorAll("#links a")].map(box);
            const lang = box(document.querySelector(".nav > .lang"));
            const brand = box(document.querySelector(".nav > .brand"));
            return {
              // One row: every link overlaps the vertical middle of the first one.
              oneRow: links.every(l => l.top < (links[0].top + links[0].bottom) / 2 && l.bottom > (links[0].top + links[0].bottom) / 2),
              linksRight: Math.max(...links.map(l => l.right)),
              linksLeft: Math.min(...links.map(l => l.left)),
              langLeft: lang.left, langRight: lang.right, brandRight: brand.right,
              wrapped: [...document.querySelectorAll("#links a")].filter(a => a.getClientRects().length > 1).map(a => a.textContent),
              scroll: document.documentElement.scrollWidth, width: document.documentElement.clientWidth,
            };
          });
          expect(r.oneRow, `${where}: links on one row`).toBe(true);
          expect(r.wrapped, `${where}: link text wrapped`).toEqual([]);
          expect(r.linksRight, `${where}: links overlap the language button`).toBeLessThanOrEqual(r.langLeft);
          expect(r.linksLeft, `${where}: links overlap the club name`).toBeGreaterThanOrEqual(r.brandRight);
          expect(r.langRight).toBeLessThanOrEqual(r.width);
          expect(r.scroll, where).toBeLessThanOrEqual(r.width + 1);
        }
      }
    });
  }
});

// ---- Homepage --------------------------------------------------------------------------------

test.describe("homepage partner promotion", () => {
  for (const lang of ["en", "ne"]) {
    test(`the hero has a third button to the partner page, and a partner section follows the ticker (${lang})`, async ({ page }) => {
      await open(page, "index.html", lang);
      const buttons = page.locator("main .hero .actions a.btn");
      await expect(buttons).toHaveCount(3);
      await expect(buttons.nth(2)).toHaveText(lang === "ne" ? NE.becomePartner : "Become a partner");
      await expect(buttons.nth(2)).toHaveAttribute("href", "partners.html");
      await expect(buttons.nth(2)).toBeVisible();

      const section = page.locator("main #partner-programme");
      await expect(section).toHaveCount(1);
      await expect(section.locator(".label")).toHaveText(lang === "ne" ? "संस्थापक साझेदारी कार्यक्रम" : "Founding Partnership Programme");
      const cta = section.locator('a.btn[href="partners.html"]');
      await expect(cta).toHaveText(lang === "ne" ? NE.becomePartner + " →" : "Become a partner →");
      await cta.scrollIntoViewIfNeeded();
      await expect(cta).toBeVisible();
      const afterTicker = await page.evaluate(() => {
        const ticker = document.querySelector("main .ticker");
        const s = document.getElementById("partner-programme");
        return !!(ticker.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING);
      });
      expect(afterTicker, "partner section comes after the ticker").toBe(true);
    });
  }

  test("the homepage partner button opens the partner page", async ({ page }) => {
    await open(page, "index.html");
    await page.locator('main #partner-programme a[href="partners.html"]').click();
    await expect(page).toHaveURL(/\/partners\.html$/);
    await expect(page.locator("main #partners h1")).toBeVisible();
  });
});
