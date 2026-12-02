// Google Analytics setup and the EU/UK cookie consent banner.
const { test, expect, PAGES, open } = require("./helpers");

const banner = page => page.locator(".ksfc-consent");
const consent = page => page.evaluate(() => dataLayer.filter(a => a[0] === "consent").map(a => ({ type: a[1], ...a[2] })));

test.describe("on every page", () => {
  for (const file of PAGES) {
    test(`${file}: Google Analytics is set up once, with consent rules first`, async ({ page }) => {
      await open(page, file);
      const steps = await page.evaluate(() => dataLayer.map(a => a[0] + (a[0] === "consent" ? ":" + a[1] : "")));
      expect(steps.filter(s => s === "config")).toHaveLength(1);
      expect(steps.lastIndexOf("consent:default")).toBeLessThan(steps.indexOf("config"));
    });
  }
});

test("EU, UK and Swiss visitors default to no analytics cookies; others default to allowed", async ({ page }) => {
  await open(page, "index.html");
  const c = await consent(page);
  const eu = c.find(x => x.type === "default" && x.region);
  expect(eu.analytics_storage).toBe("denied");
  expect(eu.region).toEqual(expect.arrayContaining(["DE", "FR", "IE", "GB", "CH", "NO", "IS", "LI", "CY"]));
  expect(eu.region).toHaveLength(32);
  const rest = c.find(x => x.type === "default" && !x.region);
  expect(rest).toMatchObject({ analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
});

test.describe("banner by time zone", () => {
  for (const [tz, shown] of [["Europe/London", true], ["Europe/Berlin", true], ["Asia/Nicosia", true], ["America/Martinique", true], ["Indian/Reunion", true], ["Asia/Kathmandu", false], ["Australia/Sydney", false], ["America/New_York", false]]) {
    test.describe(tz, () => {
      test.use({ timezoneId: tz });
      test(`banner ${shown ? "shows" : "stays hidden"}`, async ({ page }) => {
        await open(page, "index.html");
        if (shown) await expect(banner(page)).toBeVisible(); else await expect(banner(page)).toHaveCount(0);
      });
    });
  }
});

test.describe("European visitor", () => {
  test.use({ timezoneId: "Europe/Paris" });
  for (const [button, value] of [["accept", "granted"], ["decline", "denied"]]) {
    test(`choosing "${button}" closes the banner, applies and remembers the choice`, async ({ page }) => {
      await open(page, "index.html");
      await expect(banner(page)).toBeVisible();
      await expect(banner(page)).toBeInViewport({ ratio: 1 });
      for (const b of await banner(page).locator("button").all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
      await banner(page).locator(`[data-k=${button}]`).click();
      await expect(banner(page)).toHaveCount(0);
      expect((await consent(page)).filter(x => x.type === "update").pop()).toMatchObject({ analytics_storage: value });
      await open(page, "club.html");
      await expect(banner(page)).toHaveCount(0);
      expect((await consent(page)).filter(x => x.type === "update").pop()).toMatchObject({ analytics_storage: value });
    });
  }
});

test.describe("European visitor who accepted and later changes their mind", () => {
  test.use({ timezoneId: "Europe/Paris" });
  test("declining in Cookie settings removes the Google Analytics cookies already set", async ({ page, baseURL }) => {
    await open(page, "index.html");
    await banner(page).locator("[data-k=accept]").click();
    await expect(banner(page)).toHaveCount(0);
    // Google Analytics is blocked in tests, so add the cookies it would have set.
    await page.context().addCookies([
      { name: "_ga", value: "GA1.1.123.456", url: baseURL },
      { name: "_ga_TEST", value: "GS1.1.789", url: baseURL },
      { name: "site_other", value: "keep", url: baseURL },
    ]);
    const cookieNames = async () => (await page.context().cookies()).map(c => c.name).sort();
    expect(await cookieNames()).toEqual(["_ga", "_ga_TEST", "site_other"]);

    await open(page, "privacy.html");
    await expect(banner(page)).toHaveCount(0);
    await page.locator("#cookie-settings").click();
    await banner(page).locator("[data-k=decline]").click();
    await expect(banner(page)).toHaveCount(0);

    await expect.poll(cookieNames).toEqual(["site_other"]);
    expect(await page.evaluate(() => localStorage.getItem("ksfc-analytics-consent"))).toBe("denied");
    expect((await consent(page)).filter(x => x.type === "update").pop()).toMatchObject({ analytics_storage: "denied" });
  });
});

test("privacy page Cookie settings button reopens the banner, in the visitor's language", async ({ page }) => {
  await open(page, "privacy.html", "ne");
  await expect(page.locator("#cookie-settings")).toHaveText("कुकी सेटिङ");
  await page.locator("#cookie-settings").click();
  await expect(banner(page).locator("[data-k=accept]")).toHaveText("स्वीकार गर्नुहोस्");
  await page.locator(".lang").first().click();
  await expect(banner(page).locator("[data-k=accept]")).toHaveText("Accept");
  await banner(page).locator("[data-k=decline]").click();
  expect(await page.evaluate(() => localStorage.getItem("ksfc-analytics-consent"))).toBe("denied");
});

test("if an ad blocker blocks prefs.js, the Cookie settings button is hidden instead of broken", async ({ page }) => {
  await page.route("**/prefs.js*", r => r.abort());
  test.info().annotations.push({ type: "allow-errors" });
  await page.goto("/privacy.html");
  await expect(page.locator("#cookie-settings")).toBeHidden();
});
