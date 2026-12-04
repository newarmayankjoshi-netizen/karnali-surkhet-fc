// Security and privacy settings: headers, hidden files, third parties.
// These don't need a real browser, so they run once (desktop Chrome only).
const { test, expect, PAGES, ROOT, isDesktopChrome } = require("./helpers");
const fs = require("node:fs");
const path = require("node:path");
const { isIgnored } = require("./server");

const firebase = JSON.parse(fs.readFileSync(path.join(ROOT, "firebase.json"), "utf8")).hosting;
const csp = firebase.headers.find(h => h.source === "**").headers.find(h => h.key === "Content-Security-Policy").value;
const html = Object.fromEntries(PAGES.map(f => [f, fs.readFileSync(path.join(ROOT, f), "utf8")]));

test.beforeEach(({}, testInfo) => test.skip(!isDesktopChrome(testInfo), "settings checks run once"));

test("security headers are set on every page", async ({ request }) => {
  for (const file of PAGES) {
    const h = (await request.get("/" + file)).headers();
    expect(h["content-security-policy"], file).toBeTruthy();
    expect(h["x-content-type-options"], file).toBe("nosniff");
    expect(h["x-frame-options"], file).toBe("DENY");
    expect(h["referrer-policy"], file).toBeTruthy();
    expect(h["permissions-policy"], file).toBeTruthy();
    expect(h["cross-origin-opener-policy"], file).toBe("same-origin");
  }
});

test("security policy blocks inline scripts and only allows known outside services", () => {
  const scriptSrc = csp.match(/script-src ([^;]+)/)[1];
  expect(scriptSrc).not.toContain("unsafe-inline");
  expect(scriptSrc).not.toContain("unsafe-eval");
  expect(scriptSrc.split(" ").sort()).toEqual(["'self'", "https://challenges.cloudflare.com", "https://www.googletagmanager.com"]);
  // Google Analytics sends data to regional servers (e.g. region1.googletagmanager.com).
  expect(csp.match(/connect-src ([^;]+)/)[1].split(" ")).toContain("https://*.googletagmanager.com");
  for (const d of ["default-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "form-action 'self'", "base-uri 'self'", "font-src 'self'"]) expect(csp).toContain(d);
});

test("pages have no inline scripts or inline event handlers (the security policy would block them)", () => {
  for (const [file, s] of Object.entries(html)) {
    // JSON-LD (type="application/ld+json") is a data block for search engines, not code, so the policy allows it.
    expect(s.match(/<script(?![^>]*\bsrc=)(?![^>]*\btype=["']application\/ld\+json["'])[^>]*>/g), `${file} inline <script>`).toBeNull();
    expect(s.match(/\son[a-z]+\s*=\s*["']/gi), `${file} onclick= style handlers`).toBeNull();
    expect(s, `${file} javascript: links`).not.toMatch(/href=["']javascript:/i);
  }
});

test("structured data (JSON-LD) blocks are valid JSON and contain no code", () => {
  for (const [file, s] of Object.entries(html)) {
    for (const [, body] of s.matchAll(/<script[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/g)) {
      expect(() => JSON.parse(body), `${file} JSON-LD is not valid JSON`).not.toThrow();
      expect(body, `${file} JSON-LD must not close the script early`).not.toMatch(/<\/?script/i);
    }
  }
});

test("private files are never published", async ({ request }) => {
  for (const p of ["/.git/config", "/.git/HEAD", "/.gitignore", "/.firebaserc", "/firebase.json", "/package.json", "/package-lock.json",
    "/playwright.config.js", "/tests/server.js", "/functions/index.js", "/functions/.env.karnali-surkhet-fc-dbd7c", "/functions/package.json",
    "/node_modules/@playwright/test/package.json", "/CLAUDE.md", "/.claude/settings.json", "/.claude/agents/code-reviewer.md", "/.claude/review-approved.json", "/ASSET-LICENSE-NOTICE.txt", "/scripts/review-gate.js", "/.githooks/pre-push",
    "/scripts/build-news.js", "/news-src/README.md", "/news-src/templates/player-signing.md"]) {
    expect((await request.get(p)).status(), p).toBe(404);
  }
});

test("log files, test coverage and package archives would never be published", () => {
  for (const f of ["npm-debug.log", "firebase-debug.log", "functions/firebase-debug.log", "logs/x.log", "coverage/index.html", "a.tgz"]) {
    expect(isIgnored(f), f).toBe(true);
  }
  for (const f of ["index.html", "prefs.js", "fonts/OFL.txt", "sitemap.xml", "news.html", "news/a-new-era-for-football-in-karnali.html", "news/welcome-bal-gopal-shahukhala.html", "img/news/share-default.jpg"]) expect(isIgnored(f), f).toBe(false);
});

test("security.txt is published and not expired", async ({ request }) => {
  const res = await request.get("/.well-known/security.txt");
  expect(res.status()).toBe(200);
  const body = await res.text();
  expect(body).toMatch(/^Contact: mailto:admin@karnalisurkhetfc\.com$/m);
  const expires = new Date(body.match(/^Expires: (.+)$/m)[1]);
  expect(expires.getTime(), "security.txt has expired: update the Expires line").toBeGreaterThan(Date.now() + 30 * 864e5);
});

test("no page loads Google Fonts or other unexpected outside services", () => {
  const sources = [...Object.values(html), fs.readFileSync(path.join(ROOT, "lang.js"), "utf8"), fs.readFileSync(path.join(ROOT, "prefs.js"), "utf8")].join("\n");
  expect(sources).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/);
  const external = new Set([...sources.matchAll(/(?:src|href)=["'](https?:\/\/[^/"']+)/g)].map(m => m[1]));
  const allowed = ["https://www.googletagmanager.com", "https://challenges.cloudflare.com", "https://commons.wikimedia.org", "https://creativecommons.org", "https://karnalisurkhetfc.com",
    // Plain links to the club's social media pages (nothing is loaded from them).
    "https://www.facebook.com", "https://www.instagram.com",
    // News share buttons: plain links to WhatsApp's share page (Facebook's sharer is on www.facebook.com above).
    "https://wa.me"];
  expect([...external].filter(o => !allowed.includes(o))).toEqual([]);
  // Social media is linked only: no Facebook/Instagram scripts, pixels, embeds or images that would track visitors.
  expect(sources).not.toMatch(/src=["']https?:\/\/[^"']*(facebook|instagram|fbcdn|connect\.facebook)/i);
  expect(csp).not.toMatch(/facebook|instagram|fbcdn/i);
  expect(sources, "WhatsApp is only linked to, never loaded").not.toMatch(/src=["']https?:\/\/[^"']*(wa\.me|whatsapp)/i);
  expect(csp).not.toMatch(/wa\.me|whatsapp/i);
});

test("every page loads prefs.js (analytics + consent) exactly once, first in <head>", () => {
  for (const [file, s] of Object.entries(html)) {
    expect(s.match(/<script src="\/prefs\.js\?v=[^"]+"><\/script>/g), file).toHaveLength(1);
    expect(s.indexOf("/prefs.js"), `${file}: prefs.js must come before other scripts`).toBeLessThan(s.indexOf("<script", s.indexOf("/prefs.js") + 1));
    expect(s, `${file}: old inline Google Analytics code`).not.toContain("G-PGXGYXMRKR");
  }
});

test("Nepali font is self-hosted with its licence", () => {
  for (const f of ["noto-sans-devanagari-devanagari.woff2", "noto-sans-devanagari-latin.woff2", "noto-sans-devanagari-latin-ext.woff2", "OFL.txt"]) {
    expect(fs.existsSync(path.join(ROOT, "fonts", f)), f).toBe(true);
  }
});
