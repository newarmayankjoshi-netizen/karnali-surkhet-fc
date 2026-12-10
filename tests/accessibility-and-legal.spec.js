// Accessibility (WCAG 2.2 AA) and legal pages.
const { test, expect, PAGES, LANGS, open, isDesktopChrome } = require("./helpers");
const { default: AxeBuilder } = require("@axe-core/playwright");

test.describe("accessibility", () => {
  for (const file of PAGES) for (const lang of LANGS) {
    test(`${file} (${lang}) has no WCAG 2.2 AA problems`, async ({ page }, testInfo) => {
      test.skip(!isDesktopChrome(testInfo) && !/iphone/.test(testInfo.project.name), "run on desktop Chrome and iPhone");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, file, lang);
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(result.violations.map(v => `${v.id}: ${v.help} (${v.nodes.map(n => n.target.join(" ")).slice(0, 3).join(", ")})`)).toEqual([]);
    });
  }
});

test.describe("legal pages", () => {
  for (const file of ["privacy.html", "terms.html"]) {
    test(`${file} is fully translated into Nepali`, async ({ page }) => {
      await open(page, file, "ne");
      // Any run of 3+ English words (outside product names) means a missing translation.
      const english = await page.evaluate(() => [...document.querySelectorAll("main h1, main h2, main p, main button")]
        .filter(e => !e.closest("[hidden]"))
        .map(e => e.textContent.trim())
        .filter(t => /[a-z]{3,} [a-z]{3,} [a-z]{3,}/i.test(t.replace(/Google[\w ]*|Cloudflare[\w ]*|Firebase|Turnstile|Workspace|Analytics/g, ""))));
      expect(english).toEqual([]);
    });
  }

  test("privacy notice covers what privacy laws require", async ({ page }) => {
    await open(page, "privacy.html");
    const text = await page.locator("main").innerText();
    for (const required of [/run by Karnali Surkhet FC/i, /Legal basis/i, /Who receives your information/i, /United States/i, /two years/i, /Your rights/i, /30 days/i, /data protection authority/i, /under 16/i, /Last updated: \d{1,2} \w+ \d{4}/, /European Union.*asked before analytics cookies/i]) {
      expect(text, `privacy notice should mention ${required}`).toMatch(required);
    }
  });

  // TikTok added 8 Dec 2026: the notice names all three linked sites and whose privacy practices apply.
  test("privacy notice explains the Facebook, Instagram and TikTok links and whose privacy practices apply", async ({ page }) => {
    await open(page, "privacy.html");
    const section = page.locator("main h2", { hasText: "Links to other sites" }).locator("xpath=following-sibling::p[contains(., 'Facebook')][1]");
    await expect(section).toHaveText("This website links to the club's Facebook, Instagram and TikTok pages. Nothing is loaded from Facebook, Instagram or TikTok while you browse this website. If you open those links, Meta's privacy practices apply to Facebook and Instagram, and TikTok's privacy practices apply to TikTok.");
    const text = await page.locator("main").innerText();
    for (const required of [/Facebook/, /Instagram/, /TikTok pages/, /Meta's privacy practices apply to Facebook and Instagram/, /TikTok's privacy practices apply to TikTok/, /Nothing is loaded from Facebook, Instagram or TikTok/]) {
      expect(text, `privacy notice should mention ${required}`).toMatch(required);
    }
  });

  test("privacy notice says Google Analytics records which news share button is used, in English and Nepali", async ({ page }) => {
    await open(page, "privacy.html");
    await expect(page.locator("main")).toContainText("which share button is used on a news article");
    await open(page, "privacy.html", "ne");
    await expect(page.locator("main")).toContainText("समाचार लेखमा कुन सेयर बटन प्रयोग भयो");
    await expect(page.locator("main")).not.toContainText("share button");
  });

  // The partnership enquiry form (6 Dec 2026) collects company and phone number and sends
  // a confirmation email, so the notice must cover it, in English and Nepali.
  test("privacy notice covers the partnership enquiry form and its Google Analytics events", async ({ page }) => {
    await open(page, "privacy.html");
    const main = page.locator("main");
    await expect(main.locator(".notice")).toHaveText("This website uses Google Analytics and provides a contact form and a partnership enquiry form.");
    await expect(main.locator("h2", { hasText: /^Partnership enquiry form$/ })).toHaveCount(1);
    const text = await main.innerText();
    for (const required of [/company or organisation name/, /contact number/, /indicative budget/, /confirmation email/, /not stored in a database/, /two years after our last reply/,
      /on the partner page whether a partnership enquiry was sent or failed/, /Nepal, Australia or another country/,
      /Your name, company, email address, phone number, subject and message are never sent to Google Analytics/, /including partnership enquiries/]) {
      expect(text, `privacy notice should mention ${required}`).toMatch(required);
    }
  });

  test("privacy notice covers the partnership enquiry form in Nepali", async ({ page }) => {
    await open(page, "privacy.html", "ne");
    const main = page.locator("main");
    await expect(main.locator(".notice")).toHaveText("यो वेबसाइटमा Google Analytics प्रयोग गरिन्छ र सम्पर्क फारम तथा साझेदारी सोधपुछ फारम उपलब्ध छन्।");
    await expect(main.locator("h2", { hasText: /^साझेदारी सोधपुछ फारम$/ })).toHaveCount(1);
    await expect(main).not.toContainText("partnership");
  });

  // The form server limits each client by a hashed copy of its IP address, kept only in
  // memory (6 Dec 2026), so the notice must say so, in English and Nepali.
  test("privacy notice says the forms use a briefly kept, hashed copy of the visitor's IP address, in English and Nepali", async ({ page }) => {
    await open(page, "privacy.html");
    const main = page.locator("main");
    await expect(main.getByText("Cloudflare Turnstile checks for automated submissions. The form uses hashed identifiers, including a hashed copy of your IP address kept only briefly in the server's memory, to limit repeated submissions.", { exact: true })).toBeVisible();
    await expect(main.getByText("The form uses hashed identifiers to limit repeated submissions.")).toHaveCount(0);
    await open(page, "privacy.html", "ne");
    await expect(main.getByText("Cloudflare Turnstile ले स्वचालित फारम पेस गर्ने प्रयास जाँच गर्छ। दोहोरिने पेसहरू सीमित गर्न फारमले ह्यास गरिएका पहिचान कोड प्रयोग गर्छ, जसमा सर्भरको मेमोरीमा छोटो समयका लागि मात्र राखिने तपाईंको IP ठेगानाको ह्यास गरिएको प्रति पनि पर्छ।", { exact: true })).toBeVisible();
    await expect(main).not.toContainText("hashed copy of your IP address");
  });

  test("privacy notice explains the Facebook, Instagram and TikTok links in Nepali", async ({ page }) => {
    await open(page, "privacy.html", "ne");
    const main = page.locator("main");
    await expect(main.getByText("यो वेबसाइटमा क्लबको फेसबुक, इन्स्टाग्राम र टिकटक पेजका लिङ्क छन्। यो वेबसाइट हेर्दा फेसबुक, इन्स्टाग्राम वा टिकटकबाट केही पनि लोड हुँदैन। ती लिङ्क खोलेमा फेसबुक र इन्स्टाग्रामका लागि मेटाको, र टिकटकका लागि टिकटकको गोपनीयता अभ्यास लागू हुन्छ।", { exact: true })).toBeVisible();
    // The English sentence must be gone once translated.
    await expect(main.getByText("Meta's privacy practices apply")).toHaveCount(0);
    await expect(main.getByText("TikTok's privacy practices")).toHaveCount(0);
  });

  test("privacy notice shows the same last updated date in English and Nepali", async ({ page }) => {
    await open(page, "privacy.html");
    const [, day, year] = (await page.locator("main").innerText()).match(/Last updated: (\d{1,2}) \w+ (\d{4})/);
    const nepaliDigits = s => s.replace(/\d/g, d => "०१२३४५६७८९"[d]);
    await open(page, "privacy.html", "ne");
    await expect(page.locator("main")).toContainText(new RegExp(`अन्तिम अद्यावधिक: ${nepaliDigits(day)} \\S+ ${nepaliDigits(year)}।`));
    // The latest change (KSFC TV, 10 Dec 2026), in both languages.
    await expect(page.locator("main")).toContainText("अन्तिम अद्यावधिक: १० डिसेम्बर २०२६।");
    await open(page, "privacy.html");
    await expect(page.locator("main")).toContainText("Last updated: 10 December 2026.");
  });

  test("terms name the operator and governing law", async ({ page }) => {
    await open(page, "terms.html");
    const text = await page.locator("main").innerText();
    expect(text).toMatch(/operated by Karnali Surkhet FC/i);
    expect(text).toMatch(/governed by the laws of Nepal/i);
    expect(text).toMatch(/Last updated: \d{1,2} \w+ \d{4}/);
  });

  test("the sitemap tells search engines about the latest change to the privacy notice and terms", ({}, testInfo) => {
    test.skip(!isDesktopChrome(testInfo), "file check runs once");
    const fs = require("node:fs");
    const path = require("node:path");
    const { PUBLIC } = require("./helpers");
    const sitemap = fs.readFileSync(path.join(PUBLIC, "sitemap.xml"), "utf8");
    const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    for (const file of ["privacy.html", "terms.html"]) {
      const [, d, month, y] = fs.readFileSync(path.join(PUBLIC, file), "utf8").match(/Last updated: (\d{1,2}) (\w+) (\d{4})/);
      expect(MONTHS, file).toContain(month);
      const updated = `${y}-${String(MONTHS.indexOf(month) + 1).padStart(2, "0")}-${d.padStart(2, "0")}`;
      const lastmod = sitemap.match(new RegExp(`<loc>https://karnalisurkhetfc\\.com/${file.replace(".", "\\.")}</loc><lastmod>([\\d-]+)</lastmod>`));
      expect(lastmod, `${file} is in the sitemap`).toBeTruthy();
      expect(lastmod[1] >= updated, `${file}: sitemap lastmod ${lastmod[1]} should not be older than "Last updated" ${updated}`).toBe(true);
    }
    expect(sitemap).toContain("<loc>https://karnalisurkhetfc.com/privacy.html</loc><lastmod>2026-12-10</lastmod>");
  });
});
