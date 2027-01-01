// Security and privacy settings: headers, hidden files, third parties.
// These don't need a real browser, so they run once (desktop Chrome only).
const { test, expect, PAGES, LANGS, ROOT, PUBLIC, open, isDesktopChrome } = require("./helpers");
const fs = require("node:fs");
const path = require("node:path");
const { isIgnored } = require("./server");

const firebase = JSON.parse(fs.readFileSync(path.join(ROOT, "firebase.json"), "utf8")).hosting;
const csp = firebase.headers.find(h => h.source === "**").headers.find(h => h.key === "Content-Security-Policy").value;
const html = Object.fromEntries(PAGES.map(f => [f, fs.readFileSync(path.join(PUBLIC, f), "utf8")]));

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
    "/scripts/build-news.js", "/news-src/README.md", "/news-src/templates/player-signing.md",
    "/firestore.rules", "/functions/client-limit.js", "/functions/test/client-limit.test.js"]) {
    expect((await request.get(p)).status(), p).toBe(404);
  }
});

// Since 6 Dec 2026 only the public/ folder is published, so repo files (firebase.json,
// functions/, tests/, scripts/, news-src/, coverage/, archives...) can't be published at all.
// Inside public/, log files and dot-files are still hidden in case one ends up there.
test("log files and dot-files inside public/ would never be published", () => {
  for (const f of ["npm-debug.log", "firebase-debug.log", "logs/x.log", "img/x.log", ".env", ".DS_Store", "img/.DS_Store", ".secret/x.txt"]) {
    expect(isIgnored(f), f).toBe(true);
  }
  for (const f of ["index.html", "prefs.js", "fonts/OFL.txt", "sitemap.xml", "news.html", "news/a-new-era-for-football-in-karnali.html", "news/welcome-bal-gopal-shahukhala.html", "img/news/share-default.jpg", "partners.html", "partner-form.js"]) expect(isIgnored(f), f).toBe(false);
});

// Become a partner (6 Dec 2026): the page is public, and its form posts to the
// same Cloud Function as the contact form, on the site's own address.
test("the partner page and its script are published, listed in the sitemap, and the form posts to this site", async ({ request }) => {
  for (const f of ["/partners.html", "/partner-form.js?v=1"]) expect((await request.get(f)).status(), f).toBe(200);
  expect(PAGES).toContain("partners.html");
  expect(fs.readFileSync(path.join(PUBLIC, "sitemap.xml"), "utf8")).toContain("<loc>https://karnalisurkhetfc.com/partners.html</loc>");
  expect(firebase.rewrites).toContainEqual({ source: "/api/partner", function: { functionId: "sendContactMessage", region: "us-central1" } });
  expect(html["partners.html"]).toMatch(/<form id="partner-enquiry-form" action="\/api\/partner" method="post">/);
  expect(html["partners.html"]).toMatch(/<script src="partner-form\.js\?v=[^"]+"><\/script>/);
  // Only the partner page loads the partner form script.
  for (const [file, s] of Object.entries(html)) if (file !== "partners.html") expect(s, file).not.toContain("partner-form.js");
  // Kits, members and academy pages are still unpublished.
  for (const f of ["/kits.html", "/members.html", "/academy.html"]) expect((await request.get(f)).status(), f).toBe(404);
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
  const sources = [...Object.values(html), fs.readFileSync(path.join(PUBLIC, "lang.js"), "utf8"), fs.readFileSync(path.join(PUBLIC, "prefs.js"), "utf8")].join("\n");
  expect(sources).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/);
  const external = new Set([...sources.matchAll(/(?:src|href)=["'](https?:\/\/[^/"']+)/g)].map(m => m[1]));
  const allowed = ["https://www.googletagmanager.com", "https://challenges.cloudflare.com", "https://commons.wikimedia.org", "https://creativecommons.org", "https://karnalisurkhetfc.com",
    // Plain links to the club's social media pages (nothing is loaded from them).
    "https://www.facebook.com", "https://www.instagram.com", "https://www.tiktok.com",
    // News share buttons: plain links to WhatsApp's share page (Facebook's sharer is on www.facebook.com above).
    "https://wa.me", "https://x.com", "https://www.youtube.com"];
  expect([...external].filter(o => !allowed.includes(o))).toEqual([]);
  // Social media is linked only: no Facebook/Instagram/TikTok scripts, pixels, embeds or images that would track visitors.
  expect(sources).not.toMatch(/src=["']https?:\/\/[^"']*(facebook|instagram|fbcdn|connect\.facebook)/i);
  expect(csp).not.toMatch(/facebook|instagram|fbcdn/i);
  // TikTok (8 Dec 2026): no embed script (tiktok.com/embed.js), pixel (analytics.tiktok.com), CDN images or iframes.
  expect(sources).not.toMatch(/(src|data)=["']https?:\/\/[^"']*(tiktok|tiktokcdn|ttwstatic|byteoversea|ibytedtos)/i);
  expect(sources).not.toMatch(/tiktokcdn|ttwstatic|analytics\.tiktok|tiktok\.com\/embed|class=["'][^"']*tiktok-embed|ttq\./i);
  expect(sources).not.toMatch(/<(iframe|embed|object|blockquote)\b[^>]*tiktok/i);
  expect(csp).not.toMatch(/tiktok|bytedance|byteoversea|ttwstatic/i);
  expect(sources, "WhatsApp is only linked to, never loaded").not.toMatch(/src=["']https?:\/\/[^"']*(wa\.me|whatsapp)/i);
  expect(csp).not.toMatch(/wa\.me|whatsapp/i);
  expect(sources).not.toMatch(/src=["']https?:\/\/(?:x\.com|www\.youtube\.com)/i);
  expect(csp.match(/frame-src ([^;]+)/)[1].split(" ").sort()).toEqual(["https://challenges.cloudflare.com", "https://www.youtube-nocookie.com"]);
});

// What the browser actually requests, not just what the HTML says: scripts such as site.js could
// add an embed or pixel at run time. Social sites (Facebook, Instagram, TikTok) are links only.
test("no page makes any request to Facebook, Instagram or TikTok while a visitor browses it, in English and Nepali", async ({ page }) => {
  test.setTimeout(120000);
  const social = [];
  page.on("request", r => { if (/facebook|fbcdn|instagram|tiktok|byteoversea|ttwstatic|ibytedtos/i.test(new URL(r.url()).hostname)) social.push(r.url()); });
  for (const file of PAGES) {
    for (const lang of file === "index.html" || file === "contact.html" ? LANGS : ["en"]) {
      await open(page, file, lang);
      await page.locator("footer").scrollIntoViewIfNeeded();
      await expect(page.locator("footer")).toBeVisible();
    }
  }
  expect(social).toEqual([]);
});

// Personal contact details: only the club's own address is published. Team
// members' emails and WhatsApp numbers were removed (5 Dec 2026); this stops
// them (or anyone else's) coming back on any published page.
const CLUB_EMAIL = "admin@karnalisurkhetfc.com";
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /\+\s?\d[\d\s()-]{7,}\d|\b9[78]\d{8}\b/;

test("no personal email addresses or phone numbers are in any published page's HTML", () => {
  for (const [file, s] of Object.entries(html)) {
    // Contact details are stored reversed (data-r-href / data-r-text) to hide them from spam bots, so check both ways.
    for (const text of [s, [...s].reverse().join("")]) {
      expect([...new Set(text.match(EMAIL) || [])].filter(e => e !== CLUB_EMAIL), `${file}: email addresses other than the club's`).toEqual([]);
      expect(text.match(PHONE), `${file}: phone number`).toBeNull();
    }
    expect(s, `${file}: tel: link`).not.toMatch(/href=["']tel:/i);
    for (const [, r] of s.matchAll(/data-r-href="([^"]*)"/g)) {
      expect([...r].reverse().join(""), `${file}: hidden (reversed) contact link`).toBe(`mailto:${CLUB_EMAIL}`);
    }
    // WhatsApp links are only the news share buttons (no phone number in the address).
    for (const [a] of s.matchAll(/<a\b[^>]*wa\.me[^>]*>/g)) {
      expect(a, `${file}: WhatsApp link that isn't a share button`).toMatch(/class="share-link"[^>]*data-share="whatsapp"[^>]*href="https:\/\/wa\.me\/\?text=/);
    }
  }
});

test("published pages show no personal contact links once their scripts have run (English and Nepali)", async ({ page }) => {
  test.slow();
  for (const file of PAGES) for (const lang of LANGS) {
    await open(page, file, lang);
    const where = `${file} (${lang})`;
    const links = await page.locator("a[href]").evaluateAll(as => as.map(a => ({ href: a.getAttribute("href"), share: a.matches("a.share-link") })));
    for (const { href } of links.filter(l => /^mailto:/i.test(l.href))) expect(href, `${where}: email link`).toBe(`mailto:${CLUB_EMAIL}`);
    expect(links.filter(l => /^tel:/i.test(l.href)), `${where}: phone links`).toEqual([]);
    expect(links.filter(l => /wa\.me|whatsapp\.com/i.test(l.href) && !(l.share && /^https:\/\/wa\.me\/\?text=/.test(l.href))), `${where}: WhatsApp contact links`).toEqual([]);
    const text = await page.locator("body").innerText();
    expect([...new Set(text.match(EMAIL) || [])].filter(e => e !== CLUB_EMAIL), `${where}: email addresses shown`).toEqual([]);
    expect(text.match(PHONE), `${where}: phone number shown`).toBeNull();
  }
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
    expect(fs.existsSync(path.join(PUBLIC, "fonts", f)), f).toBe(true);
  }
});

// Firestore holds only the form server's short-lived rate-limit counters, written by the
// Cloud Function (the Admin SDK bypasses rules). Browsers and apps get no access at all
// (6 Dec 2026), and the rules file itself is never published.
test("Firestore rules deny every read and write, are deployed from firebase.json, and aren't published", () => {
  const config = JSON.parse(fs.readFileSync(path.join(ROOT, "firebase.json"), "utf8"));
  expect(config.firestore).toEqual({ rules: "firestore.rules" });
  const rules = fs.readFileSync(path.join(ROOT, "firestore.rules"), "utf8");
  const code = rules.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  expect(code).toMatch(/rules_version\s*=\s*['"]2['"]/);
  expect(code).toMatch(/service\s+cloud\.firestore\s*\{/);
  // One catch-all match covering every document, and its only rule is "never".
  expect(code).toMatch(/match\s+\/databases\/\{database\}\/documents\s*\{\s*match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read\s*,\s*write\s*:\s*if\s+false\s*;\s*\}\s*\}/);
  expect(code.match(/\ballow\b/g)).toHaveLength(1);
  expect(code.match(/\bmatch\b/g)).toHaveLength(2);
  expect(code).not.toMatch(/if\s+true|request\.auth|\bget\b|\blist\b|\bcreate\b|\bupdate\b|\bdelete\b/);
  // It lives at the repo root, outside the published public/ folder.
  expect(fs.existsSync(path.join(ROOT, "firestore.rules"))).toBe(true);
  expect(fs.existsSync(path.join(PUBLIC, "firestore.rules"))).toBe(false);
});

// ---- The published folder (6 Dec 2026) ------------------------------------------
// The website lives in public/ and Firebase publishes only that folder, so nothing
// else in the repo can leak. These checks keep it that way.
test.describe("only the public/ folder is published", () => {
  /** Every file in public/, as paths relative to it ("img/x.webp"). */
  function publicFiles(dir = PUBLIC, rel = "") {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
      const r = rel ? `${rel}/${e.name}` : e.name;
      return e.isDirectory() ? [r + "/", ...publicFiles(path.join(dir, e.name), r)] : [r];
    });
  }

  test("firebase.json publishes exactly the public folder", () => {
    expect(firebase.public).toBe("public");
    expect(path.join(ROOT, firebase.public)).toBe(PUBLIC);
  });

  test("public/ holds only website files (pages, scripts, styles, pictures, fonts, sitemap, robots and security text)", () => {
    const files = publicFiles();
    expect(files, "public/ looks empty").toEqual(expect.arrayContaining(["index.html", "sitemap.xml", "robots.txt", "security.txt", "fonts/OFL.txt", "img/news/share-default.jpg"]));
    // macOS Finder drops .DS_Store files everywhere; Firebase hides them ("**/.*").
    const real = files.filter(f => !f.endsWith("/") && !/(^|\/)\.DS_Store$/.test(f));
    // Only the reviewed versions of these videos may be published.
    const videos = new Map([
      ["video/dharbendra-australia.mp4", "7de437046781973c82052332b734494597887e1b1b3139f124b8ee5e0e46e973"],
      ["video/dharbendra-message-isolated-voice.mp4", "6b3e5dba47592240826054c1cdbe4b1d5b5f9c4933f78afc61aefbf75a669215"],
      ["video/sumit-shrestha-marquee.mp4", "d0b2bbc18ad9f9687b156032757736129173bd2d8ed8e331db43499faa2b9afb"],
      ["video/happy-new-year-2027.mp4", "fba922b35482e7f874f972995cedf85e0300e7b7bb2f3af90d42e19fd0515bd8"],
    ]);
    for (const [file, digest] of videos) {
      const bytes = fs.readFileSync(path.join(PUBLIC, file));
      expect(require("node:crypto").createHash("sha256").update(bytes).digest("hex"), file).toBe(digest);
    }
    // The "Add to my calendar" file: this one only, not every .ics.
    const wrongType = real.filter(f => !videos.has(f) && f !== "surkhet-karnali-fixtures.ics" && !/\.(html|js|css|webp|png|jpe?g|svg|woff2|xml|txt)$/.test(f)
      && !/^media\/[\w/-]+\.(pdf|zip)$/.test(f));
    expect(wrongType, "website files and approved media downloads only").toEqual([]);
    const txt = real.filter(f => f.endsWith(".txt"));
    expect(txt.sort(), "the only text files are robots.txt, security.txt and the font licence").toEqual(["fonts/OFL.txt", "robots.txt", "security.txt"]);
    // Repo files and folders that must stay outside public/ (any of them would be published).
    const forbidden = files.filter(f => /\.(md|json|rules|log|tgz)$/i.test(f) || /(^|\/)\.env/.test(f)
      || /(^|\/)(node_modules|functions|tests|scripts|news-src|private|coverage|logs|\.git|\.claude|\.githooks)\//.test(f));
    expect(forbidden, "repo files inside public/").toEqual([]);
  });

  test("the test server returns 404 for repo files and refuses to leave public/", async ({ baseURL }) => {
    const notFound = fs.readFileSync(path.join(PUBLIC, "404.html"), "utf8");
    // Sent exactly as written (a browser or Playwright would tidy "/../" away first),
    // so the server itself has to refuse paths that climb out of public/.
    const rawGet = p => new Promise((ok, no) => {
      const { hostname, port } = new URL(baseURL);
      require("node:http").get({ hostname, port, path: p }, res => {
        let body = ""; res.setEncoding("utf8"); res.on("data", c => body += c); res.on("end", () => ok({ status: res.statusCode, body }));
      }).on("error", no);
    });
    for (const p of ["/firebase.json", "/CLAUDE.md", "/package.json", "/firestore.rules", "/functions/index.js", "/scripts/build-news.js", "/news-src/README.md",
      "/../CLAUDE.md", "/%2e%2e/CLAUDE.md", "/%2E%2E/firebase.json", "/..%2fCLAUDE.md", "/%2e%2e%2fCLAUDE.md", "/news/../../CLAUDE.md", "/news/%2e%2e/%2e%2e/package.json"]) {
      const res = await rawGet(p);
      expect(res.status, p).toBe(404);
      expect(res.body === notFound, `${p} should get the 404 page, not a repo file`).toBe(true);
    }
    // The same files really exist at the repo root, so the 404s above come from the layout, not missing files.
    for (const f of ["firebase.json", "CLAUDE.md", "package.json", "firestore.rules", "functions/index.js", "scripts/build-news.js", "news-src/README.md"]) {
      expect(fs.existsSync(path.join(ROOT, f)), f).toBe(true);
    }
  });
});
