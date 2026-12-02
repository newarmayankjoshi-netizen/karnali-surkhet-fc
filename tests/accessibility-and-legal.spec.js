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

  test("terms name the operator and governing law", async ({ page }) => {
    await open(page, "terms.html");
    const text = await page.locator("main").innerText();
    expect(text).toMatch(/operated by Karnali Surkhet FC/i);
    expect(text).toMatch(/governed by the laws of Nepal/i);
    expect(text).toMatch(/Last updated: \d{1,2} \w+ \d{4}/);
  });
});
