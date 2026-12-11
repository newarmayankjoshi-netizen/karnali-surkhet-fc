const { test, expect, open } = require("./helpers");
const { AxeBuilder } = require("@axe-core/playwright");
const { build } = require("../scripts/build-news");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { PUBLIC, ROOT } = require("./helpers");
const metadata = require("../news-src/media.json");

for (const width of [375, 390, 768, 1024, 1440, 1920]) {
  test(`media and article layout at ${width}px in both languages`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop-chrome", "explicit viewport matrix runs once");
    await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
    for (const language of ["en", "ne"]) {
      await open(page, "news.html", language);
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.locator("#ksfc-tv")).toBeVisible();
      await expect(page.locator("#galleries .gallery-open").first()).toBeVisible();
      await expect(page.locator('#press, .media-nav a[href="#press"]')).toHaveCount(0);
      if (width > 900) {
        const lead = await page.locator(".news-featured").boundingBox();
        const secondary = await page.locator(".news-secondary").first().boundingBox();
        expect(secondary.width / (lead.width + secondary.width)).toBeGreaterThan(0.4);
        for (const poster of await page.locator(".news-secondary img").all()) {
          await poster.scrollIntoViewIfNeeded();
          const sizes = await poster.evaluate(async (image) => {
            await image.decode();
            const bounds = image.getBoundingClientRect();
            const frame = image.parentElement.getBoundingClientRect();
            return { width: bounds.width, height: bounds.height, frameWidth: frame.width, frameHeight: frame.height,
              naturalRatio: image.naturalWidth / image.naturalHeight };
          });
          expect(Math.abs(sizes.width - sizes.frameWidth)).toBeLessThanOrEqual(1);
          expect(Math.abs(sizes.height - sizes.frameHeight)).toBeLessThanOrEqual(1);
          expect(sizes.width / sizes.height).toBeCloseTo(sizes.naturalRatio, 2);
        }
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      }
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(await overflow()).toBeLessThanOrEqual(1);
      if (language === "en" && [390, 1440].includes(width)) {
        const image = page.locator(".news-featured img");
        await expect.poll(() => image.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
        await page.evaluate(() => document.fonts.ready);
        if (process.env.KSFC_REVIEW_SCREENSHOTS === "1") {
          for (const lazy of await page.locator('main img[loading="lazy"]').all()) {
            await lazy.scrollIntoViewIfNeeded();
            await lazy.evaluate((img) => img.decode());
          }
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
          await page.screenshot({ path: path.join(ROOT, "docs/review", `news-${width}.jpg`), type: "jpeg", quality: 85, fullPage: true });
        }
      }
      await page.locator(".news-featured a").click();
      await expect(page.locator("h1.news-title:visible")).toBeVisible();
      expect(await overflow()).toBeLessThanOrEqual(1);
      if (language === "en" && [390, 1440].includes(width) && process.env.KSFC_REVIEW_SCREENSHOTS === "1") {
        await page.screenshot({ path: path.join(ROOT, "docs/review", `article-${width}.jpg`), type: "jpeg", quality: 85 });
      }
    }
  });
}

test("search matches both languages, combines with category and provides an empty state", async ({ page }) => {
  await open(page, "news.html");
  const search = page.getByRole("searchbox");
  await search.fill("   SuMit   Shrestha ");
  await expect(page.locator(".news-card:visible")).toHaveCount(1);
  await page.getByRole("button", { name: "Coaching staff", exact: true }).click();
  await expect(page.getByText("No articles match your search.")).toBeVisible();
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.locator(".lang").first().click();
  await page.getByRole("searchbox", { name: "समाचार खोज्नुहोस्" }).fill("सुमित");
  await expect(page.locator(".news-card:visible").first()).toContainText("सुमित");
});

test("Load more reveals the next group and takes keyboard focus to the first newly revealed story", async ({ page }) => {
  let html = await readFile(path.join(PUBLIC, "news.html"), "utf8");
  const card = html.match(/<article class="news-card" data-category="[a-z]+">.*?<\/article>/s)[0];
  html = html.replace(card, (first) => first + card + card);
  await page.route("**/news.html?lang=en", (route) => route.fulfill({ contentType: "text/html", body: html }));
  await open(page, "news.html");
  await expect(page.locator(".news-card:visible")).toHaveCount(5);
  // Every card is shown after one click (the real list plus the two copies, as long as that is 10 or fewer).
  const total = html.match(/<article class="news-card[ "]/g).length;
  expect(total).toBeGreaterThan(5);
  expect(total).toBeLessThanOrEqual(10);
  await page.getByRole("button", { name: "Load more" }).click();
  await expect(page.locator(".news-card:visible")).toHaveCount(total);
  await expect(page.locator(".news-card").nth(5).locator("a")).toBeFocused();
  await expect(page.getByRole("button", { name: "Load more" })).toBeHidden();
});

test("gallery supports filtering, keyboard next and previous, Escape and focus return", async ({ page }) => {
  await open(page, "news.html", "ne");
  const filter = page.locator("#galleries select");
  await expect(filter.locator("option").first()).toHaveText("सबै");
  await filter.selectOption("events");
  await expect(page.locator(".gallery-open:visible")).toHaveCount(2);
  const first = page.locator(".gallery-open:visible").first();
  await first.focus();
  await page.keyboard.press("Enter");
  const dialog = page.locator(".gallery-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".gallery-count")).toHaveText("१ / २");
  const firstSrc = await dialog.locator("img").getAttribute("src");
  await page.keyboard.press("ArrowRight");
  await expect(dialog.locator(".gallery-count")).toHaveText("२ / २");
  await expect(dialog.locator("img")).not.toHaveAttribute("src", firstSrc);
  await page.keyboard.press("ArrowLeft");
  await expect(dialog.locator("img")).toHaveAttribute("src", firstSrc);
  await dialog.locator("img").evaluate((img) => {
    const emit = (type, x, property) => {
      const event = new Event(type, { bubbles: true });
      Object.defineProperty(event, property, { value: [{ clientX: x, clientY: 100 }] });
      img.dispatchEvent(event);
    };
    emit("touchstart", 180, "touches");
    emit("touchend", 70, "changedTouches");
  });
  await expect(dialog.locator(".gallery-count")).toHaveText("२ / २");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(first).toBeFocused();
});

test("configured video only requests an embed on playback and closing unloads it", async ({ page }) => {
  const video = { id: "test-video", youtube: "test_video1", title: "Test video", title_ne: "परीक्षण भिडियो",
    category: "training", format: "portrait", thumbnail: "/img/news/share-default.jpg", featured: true, duration: "1:23" };
  const videos = [video, { ...video, id: "second", youtube: "test_video2", title: "Second test video",
    category: "interviews", format: "landscape", featured: false }];
  const html = build({ ...metadata, videos, breaking: { enabled: true, article: "welcome-home-sumit-shrestha" } }).get("news.html");
  await page.route("**/news.html?lang=en", async (route) => route.fulfill({ response: await route.fetch(), body: html }));
  let requests = 0;
  await page.route("https://www.youtube-nocookie.com/**", (route) => {
    requests++;
    return route.fulfill({ contentType: "text/html", body: '<button type="button">Pause test playback</button>' });
  });
  await open(page, "news.html");
  await expect(page.locator(".news-breaking")).toContainText("Breaking news");
  await expect(page.locator("#ksfc-tv .media-video:visible")).toHaveCount(2);
  await expect(page.locator("iframe")).toHaveCount(0);
  expect(requests).toBe(0);
  const category = page.locator("#ksfc-tv select");
  for (const [key, orientation] of [["training", "portrait"], ["interviews", "landscape"]]) {
    await category.selectOption(key);
    const link = page.locator("#ksfc-tv .media-play:visible");
    await expect(link).toHaveCount(1);
    await link.click();
    await expect(page.frameLocator(".video-frame iframe").getByRole("button", { name: "Pause test playback" })).toBeVisible();
    expect(await page.locator(".video-frame").evaluate((el) => el.clientWidth / el.clientHeight)).toBeCloseTo(orientation === "portrait" ? 9 / 16 : 16 / 9, 1);
    await page.locator(".video-dialog .media-close").click();
    await expect(page.locator("iframe")).toHaveCount(0);
    await expect(link).toBeFocused();
  }
  expect(requests).toBe(2);
});

test("article copy uses the canonical URL and neighbouring and related articles resolve", async ({ page, request }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (value) => { window.copied = value; } } });
  });
  await open(page, "news/welcome-home-sumit-shrestha.html");
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Link copied." })).toBeVisible();
  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
  expect(await page.evaluate(() => window.copied)).toBe(canonical);
  const x = new URL(await page.locator('[data-share="x"]').getAttribute("href"));
  expect(x.searchParams.get("url")).toBe(canonical);
  const links = await page.locator(".news-neighbours a, .news-related a").evaluateAll((items) => items.map((link) => link.getAttribute("href")));
  expect(links.length).toBeGreaterThan(2);
  for (const link of links) expect((await request.get(link)).status()).toBe(200);
  await page.locator('.news-neighbours a[rel="next"]').click();
  await expect(page).toHaveURL(/\/news\/.+\.html$/);
  await expect(page.locator('link[rel="canonical"]')).not.toHaveAttribute("href", canonical);
});

test("axe checks the landing page, article and open image lightbox", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop-chrome", "axe checks run once");
  const audit = async () => {
    const result = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(result.violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)])).toEqual([]);
  };
  await open(page, "news.html");
  await audit();
  await page.locator(".gallery-open").first().click();
  await audit();
  await open(page, "news/welcome-home-sumit-shrestha.html", "ne");
  await audit();
});
