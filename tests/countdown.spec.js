// League kick-off countdown on matches.html (countdown.js).
// The clock is controlled with Playwright's page.clock, so the numbers are
// exact and nothing waits for real seconds to pass.
const { test, expect, PUBLIC, open, isTouch } = require("./helpers");
const fs = require("node:fs");
const path = require("node:path");

// Midnight in Nepal (UTC+05:45) on 13 February 2027.
const KICK_OFF = new Date("2027-02-13T00:00:00+05:45");
const at = ms => new Date(KICK_OFF.getTime() + ms);
const SECOND = 1000, DAY = 86_400_000;
const NE_DIGITS = "०१२३४५६७८९";
const toNe = s => s.replace(/\d/g, d => NE_DIGITS[d]);
const fromNe = s => s.replace(/[०-९]/g, d => String(NE_DIGITS.indexOf(d)));

const NAMES = {
  en: ["Days", "Hours", "Minutes", "Seconds"],
  ne: ["दिन", "घण्टा", "मिनेट", "सेकेन्ड"],
};
const TEXT = {
  en: { label: "League kick-off", date: "13 February 2027", done: "The league is under way." },
  // Nepali shows the Bikram Sambat date (1 Falgun 2083 = 13 February 2027).
  ne: { label: "लिगको सुरुवात", date: "२०८३ फागुन १ गते", done: "लिग सुरु भइसकेको छ।" },
};

const box = page => page.locator("#league-countdown");
const num = (page, unit) => box(page).locator(`[data-unit="${unit}"]`);

/** Expects the four boxes to show these numbers (English digits given; converted for Nepali). */
async function expectShows(page, [days, hours, minutes, seconds], lang = "en") {
  const conv = lang === "ne" ? toNe : s => s;
  await expect(box(page).locator(".cd-units")).toBeVisible();
  await expect(num(page, "days")).toHaveText(conv(days));
  await expect(num(page, "hours")).toHaveText(conv(hours));
  await expect(num(page, "minutes")).toHaveText(conv(minutes));
  await expect(num(page, "seconds")).toHaveText(conv(seconds));
}

/** Total seconds the boxes currently show (works for either digit set). */
async function shownSeconds(page) {
  const v = await box(page).locator("[data-unit]").allTextContents();
  const [d, h, m, s] = v.map(t => Number(fromNe(t)));
  return d * 86400 + h * 3600 + m * 60 + s;
}

test.describe("league countdown", () => {
  test("one second before midnight Nepal time on 13 February 2027 shows 0 days 00:00:01", async ({ page }) => {
    await page.clock.setFixedTime(at(-SECOND));
    await open(page, "matches.html");
    await expect(box(page).locator(".label")).toHaveText(TEXT.en.label);
    await expect(box(page).getByRole("heading", { level: 2 })).toHaveText(TEXT.en.date);
    await expectShows(page, ["0", "00", "00", "01"]);
    await expect(box(page).locator(".cd-done")).toBeHidden();
    await expect(box(page).locator(".cd-name")).toHaveText(NAMES.en);
  });

  test("shows the right days, hours, minutes and seconds left for a given moment", async ({ page }) => {
    // 4 December 2026, 09:30:15 in Nepal → 70 days 14:29:45 to go.
    await page.clock.setFixedTime(new Date("2026-12-04T09:30:15+05:45"));
    await open(page, "matches.html");
    await expectShows(page, ["70", "14", "29", "45"]);
  });

  test("shows a whole number of days exactly one day before", async ({ page }) => {
    await page.clock.setFixedTime(at(-DAY));
    await open(page, "matches.html");
    await expectShows(page, ["1", "00", "00", "00"]);
  });

  test.describe("for a visitor outside Nepal", () => {
    test.use({ timezoneId: "America/Los_Angeles" });
    test("still counts down to midnight Nepal time, not the visitor's midnight", async ({ page }) => {
      // 18:14:59 UTC on 12 February = one second before midnight in Nepal.
      await page.clock.setFixedTime(new Date("2027-02-12T18:14:59Z"));
      await open(page, "matches.html");
      await expectShows(page, ["0", "00", "00", "01"]);
    });
  });

  test("the numbers tick down one second at a time", async ({ page }) => {
    await page.clock.install({ time: at(-2 * DAY - 3 * 3600 * SECOND) });
    await open(page, "matches.html");
    // Stop the clock well after the page has loaded, then move it forward by hand.
    await page.clock.pauseAt(at(-2 * DAY - 3 * 3600 * SECOND + 60 * SECOND));
    const before = await shownSeconds(page);
    expect(before).toBeGreaterThan(2 * 86400);
    await page.clock.runFor(1000);
    await expect.poll(() => shownSeconds(page)).toBe(before - 1);
    // Five more seconds (crosses into the next minute at some point if it's close).
    await page.clock.runFor(5000);
    await expect.poll(() => shownSeconds(page)).toBe(before - 6);
    // Two-digit padding stays in place while it counts.
    for (const unit of ["hours", "minutes", "seconds"]) await expect(num(page, unit)).toHaveText(/^\d\d$/);
  });

  test("when the start time arrives the boxes hide and 'The league is under way.' shows", async ({ page }) => {
    await page.clock.install({ time: at(-60 * SECOND) });
    await open(page, "matches.html");
    await page.clock.pauseAt(at(-30 * SECOND));
    await expect(box(page).locator(".cd-units")).toBeVisible();
    await expect(box(page).locator(".cd-done")).toBeHidden();
    await page.clock.runFor(31_000);
    await expect(box(page).getByText(TEXT.en.done)).toBeVisible();
    await expect(box(page).locator(".cd-units")).toBeHidden();
    // The date is still shown above the message.
    await expect(box(page).getByRole("heading", { level: 2 })).toHaveText(TEXT.en.date);
    // It stays that way (the countdown has stopped, it doesn't come back).
    await page.clock.runFor(10_000);
    await expect(box(page).locator(".cd-units")).toBeHidden();
  });

  for (const [when, time] of [["exactly at the start time", at(0)], ["a day after the start time", at(DAY)]]) {
    test(`opening the page ${when} shows 'The league is under way.' and no countdown`, async ({ page }) => {
      await page.clock.setFixedTime(time);
      await open(page, "matches.html");
      await expect(box(page).getByText(TEXT.en.done)).toBeVisible();
      await expect(box(page).locator(".cd-units")).toBeHidden();
      // Switching language must not bring the countdown back.
      await page.locator(".lang").first().click();
      await expect(page.locator("html")).toHaveAttribute("lang", "ne");
      await expect(box(page).getByText(TEXT.ne.done)).toBeVisible();
      await expect(box(page).locator(".cd-units")).toBeHidden();
    });
  }

  test("in Nepali the numbers use Nepali digits and the labels are translated", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-04T09:30:15+05:45"));
    await open(page, "matches.html", "ne");
    await expect(box(page).locator(".label")).toHaveText(TEXT.ne.label);
    await expect(box(page).getByRole("heading", { level: 2 })).toHaveText(TEXT.ne.date);
    await expectShows(page, ["70", "14", "29", "45"], "ne");
    await expect(box(page).locator(".cd-name")).toHaveText(NAMES.ne);
    await expect(page.locator("#matches .card p").first()).toHaveText("लिग २०८३ फागुन १ गते (१३ फेब्रुअरी २०२७) देखि सुरु हुँदैछ। खेलका मिति, सुरु हुने समय र स्थान आयोजकसँग मिलाएर अन्तिम बनाइँदै छन्।");
  });

  test("switching language changes the digits straight away, and back again", async ({ page }) => {
    await page.clock.setFixedTime(at(-SECOND));
    await open(page, "matches.html");
    await expectShows(page, ["0", "00", "00", "01"]);
    await page.locator(".lang").first().click();
    await expect(page.locator("html")).toHaveAttribute("lang", "ne");
    await expectShows(page, ["0", "00", "00", "01"], "ne");
    await expect(box(page).locator(".cd-name")).toHaveText(NAMES.ne);
    await expect(box(page).getByRole("heading", { level: 2 })).toHaveText(TEXT.ne.date);
    await page.locator(".lang").first().click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expectShows(page, ["0", "00", "00", "01"]);
    await expect(box(page).locator(".cd-name")).toHaveText(NAMES.en);
    await expect(box(page).getByRole("heading", { level: 2 })).toHaveText(TEXT.en.date);
  });

  test("the countdown keeps ticking in Nepali digits", async ({ page }) => {
    await page.clock.install({ time: at(-10 * 60 * SECOND) });
    await open(page, "matches.html", "ne");
    await page.clock.pauseAt(at(-9 * 60 * SECOND));
    const before = await shownSeconds(page);
    await page.clock.runFor(1000);
    await expect.poll(() => shownSeconds(page)).toBe(before - 1);
    for (const t of await box(page).locator("[data-unit]").allTextContents()) expect(t).toMatch(/^[०-९]+$/);
  });

  test("the countdown is announced as a timer to screen readers", async ({ page }) => {
    await page.clock.setFixedTime(at(-SECOND));
    await open(page, "matches.html");
    await expect(box(page).getByRole("timer")).toBeVisible();
  });
});

test.describe("league countdown without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("still shows the kick-off date, with no empty countdown boxes", async ({ page }) => {
    await page.goto("/matches.html");
    await expect(box(page).getByText(TEXT.en.label)).toBeVisible();
    await expect(box(page).getByRole("heading", { level: 2, name: TEXT.en.date })).toBeVisible();
    await expect(box(page).locator(".cd-units")).toBeHidden();
    await expect(box(page).locator(".cd-done")).toBeHidden();
    await expect(page.getByText("The league starts on 13 February 2027.", { exact: false })).toBeVisible();
  });
});

test.describe("league countdown on small screens", () => {
  for (const lang of ["en", "ne"]) {
    for (const [what, time] of [["the countdown", new Date("2026-01-01T00:00:00+05:45")], ["the under way message", at(DAY)]]) {
      test(`${what} fits the screen in ${lang === "ne" ? "Nepali" : "English"}`, async ({ page }, testInfo) => {
        test.skip(!isTouch(testInfo), "phones and tablets only");
        // 2026-01-01 gives a three-digit day count (408 days), the widest it gets.
        await page.clock.setFixedTime(time);
        await open(page, "matches.html", lang);
        await box(page).scrollIntoViewIfNeeded();
        await expect(box(page)).toBeVisible();
        // body has overflow-x:hidden, so measure the countdown itself rather than the page scroll width.
        const problems = await page.evaluate(() => {
          const w = document.documentElement.clientWidth;
          const out = [];
          for (const e of document.querySelectorAll("#league-countdown, #league-countdown *")) {
            const r = e.getBoundingClientRect();
            if (!r.width) continue;
            const name = `${e.tagName}.${e.className} "${e.textContent.trim().slice(0, 25)}"`;
            if (r.left < -1 || r.right > w + 1) out.push(`past the screen edge: ${name}`);
            if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline") out.push(`text cut off: ${name}`);
          }
          return out;
        });
        expect(problems).toEqual([]);
      });
    }
  }
});

test.describe("countdown.js loading", () => {
  const htmlFiles = fs.readdirSync(PUBLIC).filter(f => f.endsWith(".html"));

  test("countdown.js is loaded only on matches.html, once, with a ?v= version", () => {
    for (const file of htmlFiles) {
      const html = fs.readFileSync(path.join(PUBLIC, file), "utf8");
      const tags = html.match(/<script[^>]*countdown\.js[^>]*>/g) || [];
      if (file === "matches.html") {
        expect(tags, file).toHaveLength(1);
        expect(tags[0], file).toMatch(/src="\/?countdown\.js\?v=[^"]+"/);
        // It runs after site.js and before lang.js, so lang.js's language event reaches it.
        const order = ["site.js", "countdown.js", "lang.js"].map(s => html.indexOf(`src="${s}`));
        expect(order.every(i => i >= 0), "matches.html loads site.js, countdown.js and lang.js").toBe(true);
        expect([...order].sort((a, b) => a - b), "script order").toEqual(order);
      } else {
        expect(tags, `${file} should not load countdown.js`).toEqual([]);
      }
    }
  });

  test("every page loads the same lang.js version", () => {
    const versions = new Set();
    for (const file of htmlFiles) {
      const m = fs.readFileSync(path.join(PUBLIC, file), "utf8").match(/src="\/?lang\.js\?v=([^"]+)"/);
      expect(m, `${file} loads lang.js with ?v=`).not.toBeNull();
      versions.add(m[1]);
    }
    expect([...versions], "lang.js ?v= differs between pages").toHaveLength(1);
  });

  test("countdown.js is published", async ({ request }) => {
    const res = await request.get("/countdown.js");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toMatch(/javascript/);
  });
});
