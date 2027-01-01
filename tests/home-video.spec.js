// The New Year 2027 video in the homepage banner (home-video.js, .hero-video in index.html).
// Not every test browser can decode H.264, so the buttons and the "start by itself" rules are
// tested with a stand-in player; one test plays the real file where the browser can.
const { test, expect, PUBLIC, open, isDesktopChrome } = require("./helpers");
const fs = require("node:fs");
const path = require("node:path");

const LABEL = {
  en: "Happy New Year 2027 from everyone at Surkhet Karnali FC. A snow leopard rests on a clock whose hand points to 2027.",
  ne: "सुर्खेत कर्णाली एफसी परिवारको तर्फबाट नयाँ वर्ष २०२७ को शुभकामना। घडीमाथि आराम गरिरहेको हिउँ चितुवा, घडीको सुई २०२७ तिर।",
};
const PLAY = { en: "Play video", ne: "भिडियो चलाउनुहोस्" };
const PAUSE = { en: "Pause video", ne: "भिडियो रोक्नुहोस्" };

const video = page => page.locator(".hero-video video");
const button = page => page.locator(".hero-video button");

/** Replaces the browser's player with one that only remembers whether it is playing. */
const fakePlayer = page => page.addInitScript(() => {
  const playing = new WeakSet();
  const proto = HTMLMediaElement.prototype;
  window.__plays = 0;
  Object.defineProperty(proto, "paused", { configurable: true, get() { return !playing.has(this); } });
  proto.play = function () { window.__plays++; playing.add(this); this.dispatchEvent(new Event("play")); return Promise.resolve(); };
  proto.pause = function () { playing.delete(this); this.dispatchEvent(new Event("pause")); };
});

test.describe("homepage New Year video", () => {
  for (const lang of ["en", "ne"]) {
    test(`starts by itself, silent and looping, and the button pauses and plays it (${lang})`, async ({ page }) => {
      await fakePlayer(page);
      await open(page, "index.html", lang);
      await expect(button(page)).toBeVisible();
      await expect(button(page)).toHaveAccessibleName(PAUSE[lang]);
      await expect(video(page)).toHaveAttribute("aria-label", LABEL[lang]);
      expect(await video(page).evaluate(v => ({ muted: v.muted, loop: v.loop, inline: v.hasAttribute("playsinline"), controls: v.controls, paused: v.paused })))
        .toEqual({ muted: true, loop: true, inline: true, controls: false, paused: false });

      await button(page).click();
      await expect(button(page)).toHaveAccessibleName(PLAY[lang]);
      expect(await video(page).evaluate(v => v.paused)).toBe(true);
      await button(page).click();
      await expect(button(page)).toHaveAccessibleName(PAUSE[lang]);
      expect(await video(page).evaluate(v => v.paused)).toBe(false);
    });
  }

  test("the button works from the keyboard", async ({ page }) => {
    await fakePlayer(page);
    await open(page, "index.html");
    await expect(button(page)).toHaveAccessibleName(PAUSE.en);
    await button(page).focus();
    await page.keyboard.press("Enter");
    await expect(button(page)).toHaveAccessibleName(PLAY.en);
    await page.keyboard.press("Space");
    await expect(button(page)).toHaveAccessibleName(PAUSE.en);
  });

  test("switching language changes the descriptions without restarting or pausing the video", async ({ page }) => {
    await fakePlayer(page);
    await open(page, "index.html");
    for (const lang of ["ne", "en"]) {
      await page.locator(".lang").first().click();
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(video(page)).toHaveAttribute("aria-label", LABEL[lang]);
      await expect(button(page)).toHaveAccessibleName(PAUSE[lang]);
    }
    expect(await page.evaluate(() => window.__plays)).toBe(1);
  });

  for (const [who, prepare] of [
    ["prefers reduced motion", page => page.emulateMedia({ reducedMotion: "reduce" })],
    ["is saving data", page => page.addInitScript(() => Object.defineProperty(navigator, "connection", { configurable: true, value: { saveData: true } }))],
  ]) {
    test(`a visitor who ${who} sees the poster and a Play button; nothing moves or downloads until they press it`, async ({ page }) => {
      const downloads = [];
      page.on("request", r => { if (r.url().endsWith(".mp4")) downloads.push(r.url()); });
      await prepare(page);
      await fakePlayer(page);
      await open(page, "index.html");
      await expect(button(page)).toBeVisible();
      await expect(button(page)).toHaveAccessibleName(PLAY.en);
      expect(await page.evaluate(() => window.__plays)).toBe(0);
      expect(downloads).toEqual([]);
      await button(page).click();
      await expect(button(page)).toHaveAccessibleName(PAUSE.en);
      expect(await page.evaluate(() => window.__plays)).toBe(1);
    });
  }

  test("the real video plays (in browsers that can decode it)", async ({ page }) => {
    await open(page, "index.html");
    const playable = await video(page).evaluate(v => v.canPlayType('video/mp4; codecs="avc1.640028"'));
    test.skip(!playable, "this test browser has no H.264 decoder");
    // Some browsers refuse to start a video by themselves; the button must still work.
    await expect(button(page)).toBeVisible();
    if (await video(page).evaluate(v => v.paused)) await button(page).click();
    await expect.poll(() => video(page).evaluate(v => v.currentTime)).toBeGreaterThan(0);
    await expect(button(page)).toHaveAccessibleName(PAUSE.en);
    await button(page).click();
    await expect.poll(() => video(page).evaluate(v => v.paused)).toBe(true);
    await expect(button(page)).toHaveAccessibleName(PLAY.en);
  });

  test("the video fits the screen, its button is big enough to tap, and the poster has the video's shape", async ({ page }) => {
    await fakePlayer(page);
    await open(page, "index.html");
    await video(page).scrollIntoViewIfNeeded();
    const width = await page.evaluate(() => document.documentElement.clientWidth);
    const v = await video(page).boundingBox(), b = await button(page).boundingBox();
    expect(v.width).toBeGreaterThan(200);
    expect(v.x).toBeGreaterThanOrEqual(0);
    expect(v.x + v.width).toBeLessThanOrEqual(width + 1);
    expect(v.width / v.height).toBeCloseTo(4 / 5, 1);
    expect(b.width).toBeGreaterThanOrEqual(44);
    expect(b.height).toBeGreaterThanOrEqual(44);
    // The button sits on the video, not beside or below it.
    expect(b.x).toBeGreaterThan(v.x);
    expect(b.x + b.width).toBeLessThan(v.x + v.width);
    expect(b.y + b.height).toBeLessThan(v.y + v.height);
    const poster = await video(page).evaluate(async el => {
      const img = new Image();
      img.src = el.poster;
      await img.decode();
      return img.naturalWidth / img.naturalHeight;
    });
    expect(poster).toBeCloseTo(4 / 5, 1);
  });

  test("the video takes the place of the big crest; the header and footer crests stay", async ({ page }) => {
    await open(page, "index.html");
    await expect(page.locator(".hero .crestbox, .hero img")).toHaveCount(0);
    for (const crest of ["header .brand img", "footer .footbrand img"]) {
      await page.locator(crest).scrollIntoViewIfNeeded();
      await expect(page.locator(crest)).toBeVisible();
      await expect(page.locator(crest)).toHaveAttribute("src", "crest-sm.webp");
      await expect.poll(() => page.locator(crest).evaluate(i => i.naturalWidth)).toBe(160);
    }
  });
});

test.describe("homepage New Year video without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("shows the poster picture and no button that wouldn't work", async ({ page }) => {
    await page.goto("/index.html");
    await expect(video(page)).toBeVisible();
    await expect(video(page)).toHaveAttribute("poster", "img/happy-new-year-2027-poster.webp");
    await expect(button(page)).toBeHidden();
  });
});

test.describe("homepage New Year video files", () => {
  test.beforeEach(({}, testInfo) => test.skip(!isDesktopChrome(testInfo), "file checks run once"));

  test("home-video.js and the video are only on the homepage", () => {
    const pages = fs.readdirSync(PUBLIC, { recursive: true }).map(f => f.replaceAll("\\", "/")).filter(f => f.endsWith(".html"));
    expect(pages).toContain("news/new-visual-identity.html");
    for (const file of pages) {
      const html = fs.readFileSync(path.join(PUBLIC, file), "utf8");
      const tags = html.match(/<script[^>]*home-video\.js[^>]*>/g) || [];
      if (file === "index.html") {
        expect(tags, file).toHaveLength(1);
        expect(tags[0], file).toMatch(/src="home-video\.js\?v=[^"]+"/);
      } else {
        expect(tags, `${file} should not load home-video.js`).toEqual([]);
        expect(html, file).not.toContain("happy-new-year-2027.mp4");
      }
    }
  });

  test("the script, video and poster are published", async ({ request }) => {
    for (const [file, type] of [["home-video.js", "text/javascript"], ["video/happy-new-year-2027.mp4", "video/mp4"], ["img/happy-new-year-2027-poster.webp", "image/webp"]]) {
      const res = await request.get("/" + file);
      expect(res.status(), file).toBe(200);
      expect(res.headers()["content-type"], file).toContain(type);
    }
  });
});
