// Checks that run on every page, in English and Nepali, on every device.
const { test, expect, PAGES, LANGS, open, isTouch } = require("./helpers");

for (const file of PAGES) {
  for (const lang of LANGS) {
    test.describe(`${file} (${lang})`, () => {
      test("loads without errors", async ({ page }) => {
        const res = await open(page, file, lang);
        // Opening /404.html directly is a normal page (200); real missing
        // URLs return 404, which navigation.spec.js checks.
        expect(res.status()).toBe(200);
        await expect(page.locator("main")).toBeVisible();
        await expect(page).toHaveTitle(/Karnali Surkhet FC|कर्णाली/);
      });

      test("fits the screen (no sideways scrolling)", async ({ page }) => {
        await open(page, file, lang);
        const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: document.documentElement.clientWidth }));
        expect(scroll, "page is wider than the screen").toBeLessThanOrEqual(width + 1);
      });

      test("has no broken images", async ({ page }) => {
        await open(page, file, lang);
        await page.evaluate(() => Promise.all([...document.images].map(i => { i.loading = "eager"; return i.decode().catch(() => {}); })));
        const broken = await page.evaluate(() => [...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.getAttribute("src")));
        expect(broken).toEqual([]);
      });

      test("club name in the header is not cut off", async ({ page }) => {
        await open(page, file, lang);
        const cut = await page.evaluate(() => [...document.querySelectorAll(".nav .brand strong")].filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map(e => e.textContent));
        expect(cut).toEqual([]);
      });
    });
  }

  test(`${file}: links and buttons are big enough to tap`, async ({ page }, testInfo) => {
    test.skip(!isTouch(testInfo), "touch screens only");
    await open(page, file, "en");
    // WCAG 2.2 target size: at least 24x24px, except links inside sentences.
    const small = await page.evaluate(() => [...document.querySelectorAll("a, button, input, select, textarea")].filter(e => {
      const r = e.getBoundingClientRect(), s = getComputedStyle(e);
      if (!r.width || !r.height || s.visibility === "hidden" || e.closest("p, li")) return false;
      return r.height < 24 || r.width < 24;
    }).map(e => (e.textContent || e.name || e.tagName).trim().slice(0, 30)));
    expect(small).toEqual([]);
  });
}

test("every page is listed in the sitemap and has a matching file", async ({ request }) => {
  for (const file of PAGES.filter(f => f !== "404.html")) {
    expect((await request.get("/" + file)).status(), file).toBe(200);
  }
});
