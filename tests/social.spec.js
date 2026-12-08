// Facebook, Instagram and TikTok (8 Dec 2026) links: footer "Follow us" column on every page,
// the contact page, and the structured data (JSON-LD) search engines read.
const { test, expect, PAGES, PUBLIC, open, isDesktopChrome } = require("./helpers");
const fs = require("node:fs");
const path = require("node:path");

const SOCIAL = [
  { name: "Facebook", ne: "फेसबुक", url: "https://www.facebook.com/KarnaliSurkhetFC" },
  { name: "Instagram", ne: "इन्स्टाग्राम", url: "https://www.instagram.com/karnalisurkhetfc/" },
  { name: "TikTok", ne: "टिकटक", url: "https://www.tiktok.com/@karnalisurkhetfc" },
];
const NEW_TAB = { en: "(opens in a new tab)", ne: "(नयाँ ट्याबमा खुल्छ)" };
// Every deployed page with the full footer (the 404 page has a short footer).
const FULL_FOOTER = PAGES.filter(f => f !== "404.html");

/** Checks the social links inside `area` (a locator) for one language. */
async function expectSocialLinks(area, lang) {
  const links = area.locator("a.social-link");
  await expect(links).toHaveCount(SOCIAL.length);
  for (const [i, s] of SOCIAL.entries()) {
    const a = links.nth(i);
    const name = lang === "ne" ? s.ne : s.name;
    await expect(a).toBeVisible();
    await expect(a).toHaveAttribute("href", s.url);
    await expect(a).toHaveAttribute("target", "_blank");
    // noopener stops the new tab controlling this page; noreferrer keeps the visited page private.
    expect((await a.getAttribute("rel")).split(/\s+/).sort()).toEqual(["noopener", "noreferrer"]);
    // Screen readers hear the name and that it opens a new tab; the icon is hidden from them.
    await expect(a).toHaveAccessibleName(`${name} ${NEW_TAB[lang]}`);
    await expect(a.locator("svg")).toHaveAttribute("aria-hidden", "true");
    await expect(a.locator(".sr-only")).toHaveText(" " + NEW_TAB[lang]);
  }
}

test.describe("footer social links", () => {
  for (const file of FULL_FOOTER) {
    test(`${file} footer has Follow us with Facebook, Instagram and TikTok links`, async ({ page }, testInfo) => {
      test.skip(!isDesktopChrome(testInfo) && !/iphone/.test(testInfo.project.name), "run on desktop Chrome and iPhone");
      await open(page, file);
      const column = page.locator("footer .foot > div").filter({ has: page.getByRole("heading", { name: "Follow us", exact: true }) });
      await expect(column).toHaveCount(1);
      await expectSocialLinks(column, "en");
    });
  }

  test("footer social links are in Nepali when the site is switched to Nepali", async ({ page }) => {
    await open(page, "index.html");
    await page.locator(".lang").first().click();
    await expect(page.locator("html")).toHaveAttribute("lang", "ne");
    const column = page.locator("footer .foot > div").filter({ has: page.getByRole("heading", { name: "हामीसँग जोडिनुहोस्", exact: true }) });
    await expect(column).toHaveCount(1);
    await expectSocialLinks(column, "ne");
    // Switching back restores the English text.
    await page.locator(".lang").first().click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator("footer").getByRole("heading", { name: "Follow us", exact: true })).toBeVisible();
    await expectSocialLinks(page.locator("footer"), "en");
  });

  test("footer social links stay on screen on small phones, in both languages", async ({ page }, testInfo) => {
    test.skip(!/small-phone|iphone|android/.test(testInfo.project.name), "phones only");
    for (const lang of ["en", "ne"]) {
      await open(page, "index.html", lang);
      const footer = page.locator("footer");
      await footer.scrollIntoViewIfNeeded();
      await expect(footer.locator("a.social-link").first()).toBeVisible();
      // body has overflow-x:hidden, so measure the footer itself rather than the page scroll width.
      const outside = await page.evaluate(() => {
        const w = document.documentElement.clientWidth;
        return [...document.querySelectorAll("footer .foot > div, footer .foot h2, footer a")]
          .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > w + 1); })
          .map(e => `${e.tagName} "${e.textContent.trim().slice(0, 30)}"`);
      });
      expect(outside, `${lang}: footer items past the screen edge`).toEqual([]);
      const scrolls = await page.locator("footer .foot").evaluate(e => e.scrollWidth > e.clientWidth + 1);
      expect(scrolls, `${lang}: footer grid wider than the screen`).toBe(false);
    }
  });
});

// TikTok was added on 8 Dec 2026, right after Instagram. Checked in the raw HTML of every
// published page (and the 404 page, which has no social links), so no page misses it.
test.describe("TikTok link", () => {
  const TIKTOK = SOCIAL.find(s => s.name === "TikTok").url;
  test("every page that links to Instagram also links to TikTok, right after it, with the same safe attributes", ({}, testInfo) => {
    test.skip(!isDesktopChrome(testInfo), "checks page files, runs once");
    for (const file of [...PAGES, "404.html"].filter((f, i, all) => all.indexOf(f) === i)) {
      const s = fs.readFileSync(path.join(PUBLIC, file), "utf8");
      const links = [...s.matchAll(/<a\b[^>]*class="social-link"[^>]*>[\s\S]*?<\/a>/g)].map(m => m[0]);
      const insta = links.filter(a => a.includes('href="https://www.instagram.com/'));
      const tiktok = links.filter(a => a.includes(`href="${TIKTOK}"`));
      expect(tiktok.length, `${file}: one TikTok link per Instagram link`).toBe(insta.length);
      for (const [i, a] of links.entries()) {
        if (a.includes('href="https://www.instagram.com/')) expect(links[i + 1], `${file}: TikTok right after Instagram`).toContain(`href="${TIKTOK}"`);
      }
      for (const a of tiktok) {
        expect(a, file).toContain('target="_blank"');
        expect(a, file).toContain('rel="noopener noreferrer"');
        expect(a, file).toMatch(/<svg class="social-icon"[^>]*aria-hidden="true"/);
        expect(a, file).toContain('>TikTok<span class="sr-only"> (opens in a new tab)</span></a>');
      }
      // No other TikTok address anywhere (embeds, scripts, tiktokcdn, a second account). Only
      // domain-like text counts, so the word "TikTok." at the end of a sentence is fine.
      expect([...new Set(s.match(/[^"'\s>]*tiktok[\w-]*\.[a-z]{2,}[^"'\s<]*/gi) || [])], file).toEqual(tiktok.length ? [TIKTOK] : []);
    }
  });

  test("the TikTok label is translated to Nepali (टिकटक) in lang.js", ({}, testInfo) => {
    test.skip(!isDesktopChrome(testInfo), "checks a file, runs once");
    expect(fs.readFileSync(path.join(PUBLIC, "lang.js"), "utf8")).toContain('"TikTok":"टिकटक"');
  });
});

test.describe("footer social link size", () => {
  // Each link should be only as wide as its icon + name, not stretched across the whole
  // footer column (a stretched link makes empty space clickable and looks misaligned).
  for (const file of FULL_FOOTER) {
    test(`${file} footer social links are only as wide as their icon and name, in both languages`, async ({ page }, testInfo) => {
      test.skip(!isDesktopChrome(testInfo) && !/iphone|small-phone/.test(testInfo.project.name), "run on desktop Chrome and phones");
      for (const lang of ["en", "ne"]) {
        await open(page, file, lang);
        const links = page.locator("footer a.social-link");
        await expect(links).toHaveCount(SOCIAL.length);
        await links.first().scrollIntoViewIfNeeded();
        await expect(links.first()).toBeVisible();
        const sizes = await links.evaluateAll(as => as.map(a => {
          const box = a.getBoundingClientRect();
          const column = a.parentElement.getBoundingClientRect();
          const style = getComputedStyle(a);
          const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
          // Visible content: the icon and the name (the screen-reader-only text takes no space).
          const range = document.createRange();
          range.selectNodeContents(a);
          let left = Infinity, right = -Infinity;
          for (const node of a.childNodes) {
            if (node.nodeType === 1 && node.classList.contains("sr-only")) continue;
            const r = node.nodeType === 1 ? node.getBoundingClientRect() : (range.selectNodeContents(node), range.getBoundingClientRect());
            if (r.width > 0) { left = Math.min(left, r.left); right = Math.max(right, r.right); }
          }
          return { name: a.textContent.replace(a.querySelector(".sr-only")?.textContent || "", "").trim(), link: Math.round(box.width), column: Math.round(column.width), content: Math.round(right - left), padding };
        }));
        for (const s of sizes) {
          const where = `${lang}: "${s.name}" link ${s.link}px, content ${s.content}px, column ${s.column}px`;
          expect(s.link, `${where}: link wider than its icon and name`).toBeLessThanOrEqual(s.content + s.padding + 2);
          expect(s.link, `${where}: link stretched across the footer column`).toBeLessThan(s.column * 0.8);
        }
      }
    });
  }
});

test.describe("contact page social links", () => {
  for (const lang of ["en", "ne"]) {
    test(`club administration card lists Facebook, Instagram and TikTok (${lang})`, async ({ page }) => {
      await open(page, "contact.html", lang);
      const label = page.locator("main p.contact-detail", { hasText: lang === "ne" ? "सामाजिक सञ्जाल" : "Social media" });
      await expect(label).toBeVisible();
      await expectSocialLinks(page.locator("main p.contact-social"), lang);
    });
  }
});

test.describe("structured data", () => {
  test("home page tells search engines about the club's Facebook, Instagram and TikTok (JSON-LD sameAs)", async ({ page }, testInfo) => {
    test.skip(!isDesktopChrome(testInfo), "checks page data, runs once");
    await open(page, "index.html");
    const blocks = await page.locator('head script[type="application/ld+json"]').allTextContents();
    expect(blocks).toHaveLength(1);
    const data = JSON.parse(blocks[0]);
    expect(data["@context"]).toBe("https://schema.org");
    expect(data["@type"]).toBe("SportsTeam");
    expect(data.name).toBe("Karnali Surkhet FC");
    expect(data.url).toBe("https://karnalisurkhetfc.com/");
    expect(data.sameAs).toEqual(SOCIAL.map(s => s.url));
    // The logo it names must actually exist.
    expect(fs.existsSync(path.join(PUBLIC, new URL(data.logo).pathname)), data.logo).toBe(true);
  });
});
