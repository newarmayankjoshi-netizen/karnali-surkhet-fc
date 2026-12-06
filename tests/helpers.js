// Shared test setup for every website test.
// - Fakes the outside world so tests never send real emails or analytics:
//   Google Analytics is blocked, Cloudflare Turnstile is a stand-in that
//   passes, and the contact and partner form APIs are answered by the test.
// - Fails the test if the page throws a JavaScript error or the browser
//   blocks something because of the Content Security Policy.
const base = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");

// ROOT = the repo (firebase.json, news-src, scripts...); PUBLIC = the published website.
const ROOT = path.resolve(__dirname, "..");
const PUBLIC = path.join(ROOT, "public");

// Pages to test = every page in sitemap.xml, plus the 404 page.
// Adding a page to the sitemap automatically adds it to the tests.
const PAGES = [
  ...[...fs.readFileSync(path.join(PUBLIC, "sitemap.xml"), "utf8").matchAll(/<loc>https:\/\/[^/]+\/([^<]*)<\/loc>/g)]
    .map(m => m[1] || "index.html"),
  "404.html",
];
const LANGS = ["en", "ne"];

const FAKE_TURNSTILE = `window.turnstile = {
  render(el, o) { window.__ts = o; el.textContent = "[test Cloudflare check]"; setTimeout(() => o.callback("test-token"), 30); return "w1"; },
  reset() { setTimeout(() => window.__ts && window.__ts.callback("test-token"), 30); },
};`;

const test = base.test.extend({
  // Replies the fake contact form API gives. Tests can change `api.status`.
  // The partner form API (/api/partner) has its own: `api.partnerStatus` and
  // `api.partnerAcknowledged` (false = the sponsor's confirmation email failed).
  api: async ({}, use) => { await use({ status: 200, posts: [], partnerStatus: 200, partnerAcknowledged: true, partnerPosts: [] }); },

  context: async ({ context, api }, use) => {
    await context.route(/googletagmanager\.com|google-analytics\.com|analytics\.google\.com/, r => r.abort());
    await context.route(/challenges\.cloudflare\.com/, r => r.fulfill({ contentType: "text/javascript", body: FAKE_TURNSTILE }));
    await context.route("**/api/contact/config", r => r.fulfill({ json: { siteKey: "test-site-key" } }));
    await context.route("**/api/contact", r => {
      api.posts.push(r.request().postDataJSON());
      r.fulfill({ status: api.status, json: { sent: api.status === 200 } });
    });
    await context.route("**/api/partner", r => {
      api.partnerPosts.push(r.request().postDataJSON());
      const sent = api.partnerStatus === 200;
      r.fulfill({ status: api.partnerStatus, json: sent ? { sent, acknowledged: api.partnerAcknowledged } : { sent } });
    });
    await use(context);
  },

  page: async ({ page }, use, testInfo) => {
    const problems = [];
    page.on("pageerror", e => problems.push("JavaScript error: " + e.message));
    page.on("console", m => {
      const t = m.text();
      if (m.type() === "error" && /Content Security Policy|Refused to (load|execute|apply|connect|frame)/i.test(t)) problems.push("Security policy blocked something: " + t);
    });
    await use(page);
    if (!testInfo.annotations.some(a => a.type === "allow-errors")) base.expect(problems, "page errors").toEqual([]);
  },
});

/** Open a page in a language and wait until the site's scripts have run. */
async function open(page, file, lang = "en") {
  const res = await page.goto(`/${file}?lang=${lang}`);
  await page.waitForFunction(() => document.documentElement.lang === "en" || document.documentElement.lang === "ne");
  return res;
}

const isTouch = testInfo => /iphone|android|small-phone|tablet/.test(testInfo.project.name);
const isDesktopChrome = testInfo => testInfo.project.name === "desktop-chrome";

module.exports = { test, expect: base.expect, PAGES, LANGS, ROOT, PUBLIC, open, isTouch, isDesktopChrome };
