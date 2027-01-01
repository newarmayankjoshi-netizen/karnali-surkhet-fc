// Smoke checks on the real website after a deploy.
const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "../..");
const PAGES = [...fs.readFileSync(path.join(ROOT, "public", "sitemap.xml"), "utf8").matchAll(/<loc>https:\/\/[^/]+\/([^<]*)<\/loc>/g)].map(m => m[1] || "");

test.beforeEach(async ({ context }) => {
  // Never send analytics data from tests.
  await context.route(/\/g\/collect/, r => r.abort());
});

test("every page loads with security headers and no errors or security-policy blocks", async ({ page }) => {
  const problems = [];
  // Safari reports Cloudflare's own spam-check frame trying to reach the page (contact and
  // partner forms). It comes from inside Turnstile, is harmless and the forms still work.
  // WebKit sometimes cuts the start of the message, so match the distinctive middle part.
  const turnstileFrameNotice = /challenges\.cloudflare\.com" from accessing a frame with origin "https:\/\/karnalisurkhetfc\.com"\. Protocols, domains, and ports must match\.$/;
  page.on("pageerror", e => { if (!turnstileFrameNotice.test(e.message)) problems.push(e.message); });
  page.on("console", m => { if (m.type() === "error" && /Content Security Policy|Refused to/i.test(m.text())) problems.push(m.text()); });
  for (const p of PAGES) {
    const res = await page.goto("/" + p);
    expect(res.status(), p).toBe(200);
    const h = res.headers();
    expect(h["content-security-policy"], p).not.toContain("'unsafe-inline' https://www.googletagmanager");
    expect(h["strict-transport-security"], p).toBeTruthy();
    expect(h["x-frame-options"], p).toBe("DENY");
  }
  expect(problems).toEqual([]);
});

test("real Google Analytics and Cloudflare scripts load on the contact page", async ({ page }) => {
  const loaded = new Set();
  page.on("response", r => { if (/googletagmanager\.com\/gtag\/js/.test(r.url()) && r.ok()) loaded.add("ga"); if (/challenges\.cloudflare\.com\/turnstile/.test(r.url()) && r.ok()) loaded.add("turnstile"); });
  await page.goto("/contact.html");
  await expect.poll(() => [...loaded].sort().join(","), { timeout: 20_000 }).toBe("ga,turnstile");
  await expect(page.locator("#contact-verification iframe, #contact-verification > div")).toHaveCount(1, { timeout: 20_000 });
});

test("private files are not published", async ({ request }) => {
  for (const p of ["/.git/config", "/firebase.json", "/.firebaserc", "/package.json", "/functions/index.js", "/tests/server.js", "/CLAUDE.md", "/.claude/settings.json", "/.claude/agents/code-reviewer.md", "/.claude/review-approved.json", "/.githooks/pre-push", "/playwright.config.js", "/scripts/review-gate.js",
    "/firestore.rules", "/functions/client-limit.js"]) {
    expect((await request.get(p)).status(), p).toBe(404);
  }
});

test("security.txt is published", async ({ request }) => {
  const res = await request.get("/.well-known/security.txt");
  expect(res.status()).toBe(200);
  expect(await res.text()).toContain("Contact: mailto:admin@karnalisurkhetfc.com");
});

test("the Add to my calendar file is served as a calendar", async ({ request }) => {
  const res = await request.get("/surkhet-karnali-fixtures.ics");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toMatch(/^text\/calendar\b/);
  expect((await res.text()).match(/^BEGIN:VEVENT\r?$/gm)).toHaveLength(9);
});

test("contact form server is up and refuses bad requests", async ({ request }) => {
  expect((await request.get("/api/contact/config")).status()).toBe(200);
  expect((await request.get("/api/contact")).status()).toBe(405);
  expect((await request.post("/api/contact", { data: { name: "x" } })).status()).toBe(400);
});

test("partner form server is up and refuses bad requests (no email is sent)", async ({ request }) => {
  expect((await request.get("/api/partner")).status()).toBe(405);
  expect((await request.post("/api/partner", { data: { company: "x" } })).status()).toBe(400);
});
