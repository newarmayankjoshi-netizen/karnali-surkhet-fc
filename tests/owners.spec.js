// Owners page content checks.
// Digen Shrestha's bio no longer names his company (4 Dec 2026): it must not
// come back in either language, and the shortened bio must still be translated.
const { test, expect, open, isDesktopChrome } = require("./helpers");

const COMPANY_NAMES = /Nepatop|Nepal Hilltop|Hilltop Industries|नेपाटप|हिलटप/i;

const DIGEN_BIO = {
  en: "Digen Shrestha is a business leader. His background in industrial leadership and business management brings valuable commercial and organisational expertise to Karnali Surkhet FC.",
  ne: "दिगेन श्रेष्ठ एक व्यावसायिक अगुवा हुन्। औद्योगिक नेतृत्व र व्यवसाय व्यवस्थापनको उनको पृष्ठभूमिले कर्णाली सुर्खेत एफसीमा महत्त्वपूर्ण व्यावसायिक र संगठनात्मक विशेषज्ञता ल्याउँछ।",
};

test.describe("Owners page", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(!isDesktopChrome(testInfo), "page content: desktop Chrome is enough");
  });

  for (const lang of ["en", "ne"]) {
    test(`Digen Shrestha's bio does not name his company (${lang})`, async ({ page }) => {
      await open(page, "owners.html", lang);
      const bio = page.locator("main p", { hasText: DIGEN_BIO[lang].slice(0, 20) });
      await expect(bio).toHaveText(DIGEN_BIO[lang]);
      // Whole page, including the title, description and search engine data.
      expect(await page.content()).not.toMatch(COMPANY_NAMES);
    });
  }

  test("Digen Shrestha's bio is shown in Nepali after switching language", async ({ page }) => {
    await open(page, "owners.html", "en");
    await expect(page.locator("main p", { hasText: "Digen Shrestha is a business leader." })).toBeVisible();
    await page.locator(".lang").first().click();
    await expect(page.locator("html")).toHaveAttribute("lang", "ne");
    await expect(page.locator("main p", { hasText: DIGEN_BIO.ne })).toBeVisible();
    await expect(page.locator("main")).not.toContainText("Digen Shrestha is a business leader");
    await expect(page.locator("main")).not.toContainText(COMPANY_NAMES);
  });
});
