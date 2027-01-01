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
      await page.locator('a.news-card-link[href="news/dharbendra-kunwar-message-to-karnali-fans.html"]').click();
      await expect(page.locator("h1.news-title:visible")).toBeVisible();
      expect(await overflow()).toBeLessThanOrEqual(1);
      if (language === "en" && [390, 1440].includes(width) && process.env.KSFC_REVIEW_SCREENSHOTS === "1") {
        await page.screenshot({ path: path.join(ROOT, "docs/review", `article-${width}.jpg`), type: "jpeg", quality: 85 });
      }
    }
  });
}

// The banner stays dark on the light page, so its text must stay light (it was once dark on dark).
for (const [language, heading, tabs] of [
  ["en", "News & Media Centre", ["Latest news", "SKFC TV", "Galleries"]],
  ["ne", "समाचार तथा मिडिया केन्द्र", ["ताजा समाचार", "एसकेएफसी टीभी", "तस्बिर सङ्ग्रह"]],
]) {
  test(`the banner's heading and tabs are easy to read on its dark background, in ${language === "ne" ? "Nepali" : "English"}`, async ({ page }) => {
    await open(page, "news.html", language);
    const banner = page.locator(".news-masthead");
    await expect(banner.locator("h1 span:visible")).toHaveText(heading);
    await expect(banner.locator(".media-nav a span:visible")).toHaveText(tabs);
    // The gradient runs between these two colours, so text readable on both ends is readable all along it.
    await expect(banner).toHaveCSS("background-image", /^linear-gradient\(115deg, rgb\(10, 19, 66\), rgb\(4, 9, 33\) 78%\)$/);
    const spans = banner.locator("h1 span:visible, .media-nav a span:visible");
    // The page fades in when it opens; once it has, nothing may be left see-through.
    await expect.poll(() => spans.evaluateAll((all) => all.flatMap((span) => {
      const faded = [];
      for (let e = span; e; e = e.parentElement) if (getComputedStyle(e).opacity !== "1") faded.push(e.className || e.tagName);
      return faded;
    })), "see-through parts").toEqual([]);
    const texts = await spans.evaluateAll((all) => all.map((span) => ({ text: span.textContent, color: getComputedStyle(span).color })));
    expect(texts).toHaveLength(1 + tabs.length);
    const luminance = (rgb) => {
      const [r, g, b] = rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const { text, color } of texts) {
      expect(color, `${text}: a solid colour`).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
      for (const background of [[10, 19, 66], [4, 9, 33]]) {
        const [light, dark] = [luminance(color.match(/\d+/g).map(Number)), luminance(background)].sort((a, b) => b - a);
        expect((light + 0.05) / (dark + 0.05), `${text}: contrast of ${color} on rgb(${background})`).toBeGreaterThanOrEqual(4.5);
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
  html = html.replace(card, (first) => first + card);
  await page.route("**/news.html?lang=en", (route) => route.fulfill({ contentType: "text/html", body: html }));
  await open(page, "news.html");
  await expect(page.locator(".news-card:visible")).toHaveCount(5);
  // Five more cards with each click, until the whole list (the real one plus the copy) is shown.
  const total = html.match(/<article class="news-card[ "]/g).length;
  expect(total).toBeGreaterThan(5);
  for (let shown = 5; shown < total; shown += 5) {
    await page.getByRole("button", { name: "Load more" }).click();
    await expect(page.locator(".news-card:visible")).toHaveCount(Math.min(shown + 5, total));
    await expect(page.locator(".news-card").nth(shown).locator("a")).toBeFocused();
  }
  await expect(page.getByRole("button", { name: "Load more" })).toBeHidden();
});

test("Dharbendra Kunwar’s welcome gallery has only the two photos in English and Nepali", async ({ page }) => {
  for (const [language, name] of [["en", "Dharbendra Kunwar in Australia"], ["ne", "अस्ट्रेलियामा"]]) {
    await open(page, "news.html", language);
    await page.locator("#galleries select").selectOption("players");
    const album = page.locator(".gallery-group").filter({ has: page.getByRole("heading", { name }) });
    await expect(album.locator("video, .media-play")).toHaveCount(0);
    await expect(album.locator(".gallery-open")).toHaveCount(2);
    await album.locator(".gallery-open").first().click();
    const image = page.locator(".gallery-dialog img");
    for (const index of [1, 2]) {
      await expect(image).toHaveAttribute("src", new RegExp(`/dharbendra-australia-${index}\\.jpg$`));
      await image.evaluate((img) => img.decode());
      await expect(image).toBeVisible();
      if (index === 1) await page.keyboard.press("ArrowRight");
    }
  }
});

test("Dharbendra Kunwar’s airport welcome gallery shows its four photos with captions in English and Nepali", async ({ page }) => {
  for (const [language, name, caption] of [
    ["en", "Dharbendra Kunwar welcomed at the airport", "Dharbendra Kunwar is welcomed at the airport with flowers and a club scarf."],
    ["ne", "विमानस्थलमा धर्वेन्द्र कुँवरको स्वागत", "विमानस्थलमा फूल र क्लबको स्कार्फसहित धर्वेन्द्र कुँवरको स्वागत।"],
  ]) {
    await open(page, "news.html", language);
    await page.locator("#galleries select").selectOption("players");
    const album = page.locator(".gallery-group").filter({ has: page.getByRole("heading", { name, exact: true }) });
    await expect(album.locator(".gallery-open")).toHaveCount(4);
    await album.locator(".gallery-open").first().click();
    const dialog = page.locator(".gallery-dialog");
    await expect(dialog.locator("figcaption")).toContainText(caption);
    const image = dialog.locator("img.gallery-full");
    const gallery = metadata.galleries.find((g) => g.title === "Dharbendra Kunwar welcomed at the airport");
    for (const [i, photo] of ["welcome-1", "welcome-2", "flowers", "cameras"].entries()) {
      const details = gallery.photos[i];
      await expect(image).toHaveAttribute("src", new RegExp(`/dharbendra-arrival-${photo}\\.webp$`));
      await expect(image).toHaveAttribute("alt", language === "ne" ? details.alt_ne : details.alt);
      await expect(dialog.locator("figcaption")).toContainText(language === "ne" ? details.caption_ne : details.caption);
      await image.evaluate((img) => img.decode());
      if (photo !== "cameras") await page.keyboard.press("ArrowRight");
    }
  }
});

test("gallery supports filtering, keyboard next and previous, Escape and focus return", async ({ page }) => {
  await open(page, "news.html", "ne");
  const filter = page.locator("#galleries select");
  await expect(filter.locator("option").first()).toHaveText("सबै");
  await filter.selectOption("events");
  await expect(page.locator(".gallery-open:visible")).toHaveCount(13);
  const first = page.locator(".gallery-open:visible").first();
  await first.focus();
  await page.keyboard.press("Enter");
  const dialog = page.locator(".gallery-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".gallery-count")).toHaveText("१ / ११");
  const firstSrc = await dialog.locator("img").getAttribute("src");
  await page.keyboard.press("ArrowRight");
  await expect(dialog.locator(".gallery-count")).toHaveText("२ / ११");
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
  await expect(dialog.locator(".gallery-count")).toHaveText("२ / ११");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(first).toBeFocused();
});

for (const file of ["dharbendra-australia", "dharbendra-message-isolated-voice", "sumit-shrestha-marquee"]) {
  test(`SKFC TV plays ${file} under Signings and unloads it on close in both languages`, async ({ page, request }) => {
    const src = `/video/${file}.mp4`;
    const probe = await request.get(src, { headers: { Range: "bytes=0-1" } });
    expect(probe.status()).toBe(206);
    expect(probe.headers()["content-type"]).toBe("video/mp4");
    expect(probe.headers()["content-range"]).toMatch(/^bytes 0-1\/\d+$/);
    expect(await probe.body()).toHaveLength(2);
    for (const language of ["en", "ne"]) {
      await open(page, "news.html", language);
      const link = page.locator(`#ksfc-tv [data-media-category="signings"] .media-play[href="${src}"]`);
      await link.click();
      const dialog = page.locator(".video-dialog");
      const video = dialog.locator("video");
      await expect(video).toBeVisible();
      await expect(video).toHaveAttribute("src", src);
      await expect(video).toHaveJSProperty("controls", true);
      await expect(video).toHaveJSProperty("playsInline", true);
      await expect(dialog.locator("iframe")).toHaveCount(0);
      if (await video.evaluate((v) => v.canPlayType("video/mp4"))) {
        await video.evaluate(async (v) => {
          v.muted = true;
          await v.play();
        });
        await expect.poll(() => video.evaluate((v) => v.currentTime)).toBeGreaterThan(0);
      }
      await dialog.locator(".media-close").click();
      await expect(dialog).toBeHidden();
      await expect(video).toHaveCount(0);
      await expect(link).toBeFocused();
    }
  });
}

test("configured video only requests an embed on playback and closing unloads it", async ({ page }) => {
  const video = { id: "sumit-shrestha-marquee", youtube: "test_video1", title: "Test video", title_ne: "परीक्षण भिडियो",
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

test("Dharbendra’s news article plays his message in both languages", async ({ page }) => {
  for (const language of ["en", "ne"]) {
    await open(page, "news.html", language);
    await page.locator('a.news-card-link[href="news/dharbendra-kunwar-message-to-karnali-fans.html"]').click();
    await expect(page).toHaveURL(/dharbendra-kunwar-message-to-karnali-fans\.html/);
    const video = page.locator(".news-figure video");
    await expect(video).toHaveAttribute("poster", "/img/news/dharbendra-kunwar-greeting.jpg");
    await expect(video).toHaveAttribute("src", "/video/dharbendra-message-isolated-voice.mp4");
    await expect(video).toHaveJSProperty("controls", true);
    await expect(video).toHaveAccessibleName(language === "en" ? /Why Dharbendra Kunwar Is Coming Home/ : /धर्वेन्द्र कुँवर किन कर्णालीका लागि/);
    await video.scrollIntoViewIfNeeded();
    if (await video.evaluate(v => v.canPlayType('video/mp4; codecs="avc1.64001f, mp4a.40.2"'))) {
      await video.evaluate(async v => { v.muted = true; await v.play(); });
      await expect.poll(() => video.evaluate(v => v.currentTime)).toBeGreaterThan(0);
      await video.evaluate(v => v.pause());
    }
  }
});

// All the photos from the player auction of 26 December 2026, shown together.
const AUCTION_PHOTOS = ["venue-entrance", "club-flag", "player-auction-wall", "auction-hall", "club-table", "club-group",
  "club-group-entrance", "auction-table", "star-player-cards", "squad-board", "club-board-crest"];
const AUCTION_ALBUM = metadata.galleries[0];
const toNe = n => String(n).replace(/\d/g, d => "०१२३४५६७८९"[d]);

for (const [language, title] of [["en", "NFL Player Auction, 26 December 2026"], ["ne", "एनएफएल खेलाडी अक्सन, २०८३ पुस ११"]]) {
  test(`the first gallery shows all 11 player auction photos, described in ${language === "ne" ? "Nepali" : "English"}`, async ({ page }) => {
    await open(page, "news.html", language);
    const album = page.locator("#galleries .gallery-group").first();
    await expect(album.locator("h3 [data-lang-only]:visible")).toHaveText(title);
    await expect(album.locator(".gallery-open")).toHaveCount(11);
    for (const [i, name] of AUCTION_PHOTOS.entries()) {
      const link = album.locator(".gallery-open").nth(i);
      await expect(link).toHaveAttribute("href", new RegExp(`/img/news/nfl-auction-day-${name}\\.webp$`));
      const img = link.locator("img");
      await expect(img).toHaveAttribute("alt", AUCTION_ALBUM.photos[i][language === "ne" ? "alt_ne" : "alt"]);
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate(e => e.complete && e.naturalWidth), name).toBeGreaterThan(0);
      const size = await img.evaluate(e => [e.naturalWidth / e.naturalHeight, +e.getAttribute("width") / +e.getAttribute("height")]);
      expect(size[0], `${name}: width and height match the picture`).toBeCloseTo(size[1], 1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });

  test(`the auction photos open large and go through all 11, wrapping round, in ${language === "ne" ? "Nepali" : "English"}`, async ({ page }) => {
    await open(page, "news.html", language);
    const first = page.locator("#galleries .gallery-group").first().locator(".gallery-open").first();
    await first.click();
    const dialog = page.locator(".gallery-dialog");
    const count = dialog.locator(".gallery-count");
    for (let i = 0; i <= 11; i++) {
      const n = i % 11;
      await expect(count).toHaveText(language === "ne" ? `${toNe(n + 1)} / ११` : `${n + 1} / 11`);
      await expect(dialog.locator("img.gallery-full")).toHaveAttribute("src", new RegExp(`nfl-auction-day-${AUCTION_PHOTOS[n]}\\.webp$`));
      await expect(dialog.locator("figcaption [data-lang-only]:visible")).toHaveText(AUCTION_ALBUM.photos[n][language === "ne" ? "caption_ne" : "caption"]);
      await page.keyboard.press("ArrowRight");
    }
    await page.keyboard.press("Escape");
    await expect(first).toBeFocused();
  });
}
