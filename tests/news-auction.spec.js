// The 14 players secured at the Nepal Football League Auction (26 Dec 2026, published 27 Dec).
// The facts below are written out here on purpose (not read from the article source), so a
// change to a name, category or price in the article makes these tests fail.
const { test, expect, open, PUBLIC, isDesktopChrome } = require("./helpers");
const fs = require("node:fs");
const path = require("node:path");
const { default: AxeBuilder } = require("@axe-core/playwright");
const { imageSize } = require("../scripts/build-news.js");

const SITE = "https://karnalisurkhetfc.com";
const SLUG = "nfl-auction-2026-new-players";
const FILE = `news/${SLUG}.html`;
const URL_ = `${SITE}/${FILE}`;
const TITLE = "Meet the 14 players we secured at the NFL Auction";
const TITLE_NE = "एनएफएल अक्सनमा अनुबन्ध गरिएका हाम्रा १४ खेलाडी";
const SUMMARY = "Surkhet Karnali FC secured 14 players at the Nepal Football League Auction on 26 December 2026.";
const SUMMARY_NE = "सुर्खेत कर्णाली एफसीले २०८३ पुस ११ गते भएको नेपाल फुटबल लिग अक्सनमा १४ खेलाडी अनुबन्ध गरेको छ।";
const DATE_NE = "२०८३ पुस १२"; // 27 December 2026 in Bikram Sambat (26 December = पुस ११)
const POSTER = "/img/news/nfl-auction-squad-poster.webp";
const SHARE = "/img/news/nfl-auction-squad-share.jpg";

const CATEGORY = { A: ["Category A", "वर्ग ए"], B: ["Category B", "वर्ग बी"], C: ["Category C", "वर्ग सी"], U18: ["U-18 draft", "यु-१८ ड्राफ्ट"] };
// Price in lakh rupees: how it is written in English and Nepali.
const PRICE = { 1: ["Rs 1 lakh", "रु १ लाख"], 1.5: ["Rs 1.5 lakh", "रु १.५ लाख"], 2.5: ["Rs 2.5 lakh", "रु २.५ लाख"],
  4.5: ["Rs 4.5 lakh", "रु ४.५ लाख"], 7.5: ["Rs 7.5 lakh", "रु ७.५ लाख"] };

// [image file, name, Nepali name, category, price]
const SQUAD = [
  { heading: ["Goalkeepers", "गोलकिपर"], position: ["goalkeeper", "गोलकिपर"], players: [
    ["pujan-hona", "Pujan Hona", "पुजन होना", "B", 2.5],
    ["amit-tamatta", "Amit Tamatta", "अमित तमट्टा", "B", 4.5]] },
  { heading: ["Defenders", "डिफेन्डर"], position: ["defender", "डिफेन्डर"], players: [
    ["ajay-chaudhary", "Ajay Chaudhary", "अजय चौधरी", "B", 1.5],
    ["puskar-khadka", "Puskar Khadka", "पुष्कर खड्का", "B", 4.5],
    ["subash-tharu", "Subash Tharu", "सुवास थारु", "C", 2.5],
    ["bimal-pandey", "Bimal Pandey", "विमल पाण्डे", "A", 7.5],
    ["shankar-tharu", "Shankar Tharu", "शंकर थारु", "A", 7.5]] },
  { heading: ["Midfielders", "मिडफिल्डर"], position: ["midfielder", "मिडफिल्डर"], players: [
    ["jenish-parajapati", "Jenish Parajapati", "जेनिश प्रजापति", "C", 1.5],
    ["sachin-gurung", "Sachin Gurung", "सचिन गुरुङ", "C", 1.5],
    ["sudip-gurung", "Sudip Gurung", "सुदीप गुरुङ", "B", 2.5]] },
  { heading: ["Forwards", "फरवार्ड"], position: ["forward", "फरवार्ड"], players: [
    ["dikesh-lama", "Dikesh Lama", "दिकेश लामा", "C", 1.5],
    ["yubraaj-khadka", "Yubraaj Khadka", "युवराज खड्का", "A", 4.5],
    ["laxman-thame", "Laxman Thame", "लक्ष्मण थामे", "U18", 1],
    ["digvijay-shahi", "Digvijay Shahi", "दिग्विजय शाही", "U18", 1]] },
];
const PLAYERS = SQUAD.flatMap(g => g.players.map(p => ({ file: p[0], name: p[1], name_ne: p[2], category: p[3], price: p[4], position: g.position })));
const altFor = (p, l) => l === 0
  ? `Nepal Football League auction card: ${p.name}, ${p.position[0]}, ${CATEGORY[p.category][0]}, ${PRICE[p.price][0]}`
  : `नेपाल फुटबल लिग अक्सन कार्ड: ${p.name_ne}, ${p.position[1]}, ${CATEGORY[p.category][1]}, ${PRICE[p.price][1]}`;

const body = page => page.locator("main .news-body:visible");
const card = page => page.locator(".news-list .news-card").nth(1); // second, after Kengo Kimura's welcome (2 Jan 2027)

test("the squad adds up: 14 players (2, 5, 3 and 4 by position), Rs 44 lakh in total, Pandey and Shankar Tharu the dearest", () => {
  expect(SQUAD.map(g => g.players.length)).toEqual([2, 5, 3, 4]);
  expect(PLAYERS).toHaveLength(14);
  expect(PLAYERS.reduce((sum, p) => sum + p.price, 0)).toBe(44);
  const top = Math.max(...PLAYERS.map(p => p.price));
  expect(top).toBe(7.5);
  expect(PLAYERS.filter(p => p.price === top).map(p => p.name)).toEqual(["Bimal Pandey", "Shankar Tharu"]);
});

test("the news list shows the auction signings second, in English and Nepali", async ({ page }) => {
  for (const [lang, title, summary, date, category] of [
    ["en", TITLE, SUMMARY, "27 December 2026", "Players"], ["ne", TITLE_NE, SUMMARY_NE, DATE_NE, "खेलाडी"]]) {
    await open(page, "news.html", lang);
    await expect(card(page), lang).not.toHaveClass(/news-featured/);
    await expect(card(page).locator("a.news-card-link"), lang).toHaveAttribute("href", FILE);
    await expect(card(page).locator("h3:visible"), lang).toHaveText(title);
    await expect(card(page).locator(".news-summary:visible"), lang).toHaveText(summary);
    await expect(card(page).locator(".news-meta time span:visible"), lang).toHaveText(date);
    await expect(card(page).locator(".news-meta"), lang).toContainText(category);
    const img = card(page).locator(".news-card-media img");
    await expect(img, lang).toHaveAttribute("src", POSTER.slice(1));
    await expect.poll(() => img.evaluate(i => i.complete && i.naturalWidth), lang).toBeGreaterThan(0);
  }
  await card(page).locator("a.news-card-link").click();
  await expect(page).toHaveURL(new RegExp(`/${FILE.replace(".", "\\.")}`));
});

for (const [l, lang] of [[0, "en"], [1, "ne"]]) {
  const language = l ? "Nepali" : "English";

  test(`lists all 14 players by position with their category and price, in ${language}`, async ({ page }) => {
    await open(page, FILE, lang);
    await expect(page.locator("main h1:visible")).toHaveText([TITLE, TITLE_NE][l]);
    await expect(page.locator("main .news-lede:visible")).toHaveText([SUMMARY, SUMMARY_NE][l]);
    await expect(page.locator("main .news-meta time span:visible")).toHaveText(["27 December 2026", DATE_NE][l]);
    await expect(body(page).locator("h2")).toHaveText(SQUAD.map(g => g.heading[l]));
    const tables = body(page).locator("table");
    await expect(tables).toHaveCount(4);
    for (const [i, group] of SQUAD.entries()) {
      await expect(tables.nth(i).getByRole("columnheader")).toHaveText([["Player", "Category", "Price"], ["खेलाडी", "वर्ग", "मूल्य"]][l]);
      const rows = await tables.nth(i).locator("tbody tr").evaluateAll(trs => trs.map(tr => [...tr.cells].map(c => c.textContent.trim())));
      expect(rows, group.heading[0]).toEqual(group.players.map(p => [p[1 + l], CATEGORY[p[3]][l], PRICE[p[4]][l]]));
    }
    await expect(body(page)).toContainText(["two goalkeepers, five defenders, three midfielders and four forwards", "दुई गोलकिपर, पाँच डिफेन्डर, तीन मिडफिल्डर र चार फरवार्ड"][l]);
    await expect(body(page)).toContainText(["at Rs 7.5 lakh each", "रु ७.५ लाखका साथ"][l]);
    if (l) await expect(page.locator("main [data-lang-only=en]:visible")).toHaveCount(0);
    else await expect(page.locator("main .news-body[data-lang-only=ne]")).toBeHidden();
  });

  test(`each player's auction card loads under their position and is described in ${language}`, async ({ page }) => {
    await open(page, FILE, lang);
    const galleries = body(page).locator(".news-posters");
    await expect(galleries).toHaveCount(4);
    for (const [i, group] of SQUAD.entries()) {
      const images = galleries.nth(i).locator("img");
      await expect(images).toHaveCount(group.players.length);
      const players = PLAYERS.filter(p => p.position === group.position);
      for (const [j, p] of players.entries()) {
        const img = images.nth(j);
        await expect(img).toHaveAttribute("src", `/img/news/nfl-auction-${p.file}.webp`);
        await expect(img).toHaveAttribute("alt", altFor(p, l));
        await img.scrollIntoViewIfNeeded();
        await expect.poll(() => img.evaluate(e => e.complete && e.naturalWidth), p.name).toBe(720);
        const shown = await img.evaluate(e => ({ natural: [e.naturalWidth, e.naturalHeight], attrs: [+e.getAttribute("width"), +e.getAttribute("height")], ratio: e.getBoundingClientRect().width / e.getBoundingClientRect().height }));
        expect(shown.natural, p.name).toEqual([720, 900]);
        expect(shown.attrs, p.name).toEqual([720, 900]);
        expect(shown.ratio, `${p.name} is not stretched`).toBeCloseTo(0.8, 1);
      }
    }
  });
}

test("switching language on the page swaps the tables and the squad picture's description both ways", async ({ page }) => {
  await open(page, FILE);
  const poster = page.locator("figure.news-figure img");
  const firstRow = body(page).locator("tbody tr").first();
  await expect(poster).toHaveAttribute("alt", "Auction cards of the 14 players secured by Surkhet Karnali FC");
  await page.locator(".lang").first().click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ne");
  await expect(firstRow).toContainText("पुजन होना");
  await expect(poster).toHaveAttribute("alt", "सुर्खेत कर्णाली एफसीले अनुबन्ध गरेका १४ खेलाडीका अक्सन कार्ड");
  await page.locator(".lang").first().click();
  await expect(firstRow).toContainText("Pujan Hona");
  await expect(poster).toHaveAttribute("alt", "Auction cards of the 14 players secured by Surkhet Karnali FC");
});

test("sharing the article shows the 1200 × 630 squad picture and this article's address", async ({ page }) => {
  expect(imageSize(SHARE.slice(1))).toEqual([1200, 630]);
  await open(page, FILE);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", SITE + SHARE);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", URL_);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", URL_);
  const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(ld).toMatchObject({ "@type": "NewsArticle", headline: TITLE, datePublished: "2026-12-27", image: [SITE + SHARE], mainEntityOfPage: URL_ });
  const fb = new URL(await page.locator('a.share-link[data-share="facebook"]').getAttribute("href"));
  expect(fb.searchParams.get("u")).toBe(URL_);
});

test("the sitemap lists the article with its date", ({}, testInfo) => {
  test.skip(!isDesktopChrome(testInfo), "file check runs once");
  const sitemap = fs.readFileSync(path.join(PUBLIC, "sitemap.xml"), "utf8");
  expect(sitemap).toContain(`<loc>${URL_}</loc><lastmod>2026-12-27</lastmod>`);
});

test("cards and tables fit the screen in English and Nepali", async ({ page }) => {
  for (const lang of ["en", "ne"]) {
    await open(page, FILE, lang);
    await expect(body(page).locator("table").first()).toBeVisible();
    const out = await page.evaluate(() => [...document.querySelectorAll("main .news-posters img, main table, main th, main td")]
      .filter(e => e.checkVisibility())
      .filter(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > document.documentElement.clientWidth + 1; })
      .map(e => e.getAttribute("alt") || e.textContent.trim().slice(0, 40)));
    expect(out, lang).toEqual([]);
  }
});

// Position counters, sliding cards and the card viewer (front matter "layout: squad").
const COUNTS = SQUAD.map(g => g.players.length);
const NE_DIGITS = ["२", "५", "३", "४"];
const stats = page => page.locator(".squad-stats:visible .squad-stat");
const squadCards = page => body(page).locator(".squad-card");
const viewer = page => page.locator("dialog.squad-dialog");
const big = page => viewer(page).locator("img.squad-big");
const counter = page => viewer(page).locator(".squad-count");
const srcOf = i => new RegExp(`/img/news/nfl-auction-${PLAYERS[i].file}\\.webp$`);
const LABELS = [
  { dialog: "Player card", prev: "Previous card", next: "Next card", close: "Close", count: n => `${n} / 14` },
  { dialog: "खेलाडी कार्ड", prev: "अघिल्लो कार्ड", next: "अर्को कार्ड", close: "बन्द गर्नुहोस्", count: n => `${String(n).replace(/\d/g, d => "०१२३४५६७८९"[d])} / १४` },
];

/** The viewer shows player number i (from 0) in language l. */
async function expectShowing(page, i, l) {
  await expect(big(page)).toHaveAttribute("src", srcOf(i));
  await expect(big(page)).toHaveAttribute("alt", altFor(PLAYERS[i], l));
  await expect(counter(page)).toHaveText(LABELS[l].count(i + 1));
}

for (const [l, lang] of [[0, "en"], [1, "ne"]]) {
  const language = l ? "Nepali" : "English";

  test(`shows one counter for each position with the number of players, in ${language}`, async ({ page }) => {
    await open(page, FILE, lang);
    await expect(page.locator(".squad-stats")).toHaveCount(2);
    await expect(page.locator(".squad-stats:visible")).toHaveCount(1);
    await expect(stats(page).locator(".squad-number")).toHaveText(l ? NE_DIGITS : COUNTS.map(String));
    await expect(stats(page).locator(".squad-label")).toHaveText(SQUAD.map(g => g.heading[l]));
    for (const [i, group] of SQUAD.entries()) {
      await expect(stats(page).nth(i)).toHaveAccessibleName(new RegExp(`${l ? NE_DIGITS[i] : COUNTS[i]}\\s*${group.heading[l]}`));
    }
  });

  test(`pressing a position counter scrolls to that position, in ${language}`, async ({ page }) => {
    await open(page, FILE, lang);
    for (const i of [2, 0, 3]) {
      await stats(page).nth(i).click();
      const heading = body(page).locator("h2").nth(i);
      await expect(heading).toBeInViewport();
      // At the top of the screen, but not hidden under the header.
      await expect.poll(() => heading.evaluate(h => Math.round(h.getBoundingClientRect().top)), SQUAD[i].heading[l]).toBeLessThan(150);
      expect(await heading.evaluate(h => h.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
      await stats(page).first().scrollIntoViewIfNeeded();
    }
  });

  test(`tapping a card opens it large with its number and labelled buttons, in ${language}`, async ({ page }) => {
    await open(page, FILE, lang);
    await expect(viewer(page)).toBeHidden();
    await expect(squadCards(page)).toHaveCount(14);
    await expect(squadCards(page).nth(2)).toHaveAccessibleName(altFor(PLAYERS[2], l));
    await squadCards(page).nth(2).click();
    await expect(viewer(page)).toBeVisible();
    await expect(page.getByRole("dialog", { name: LABELS[l].dialog })).toBeVisible();
    await expectShowing(page, 2, l);
    await expect.poll(() => big(page).evaluate(e => e.complete && e.naturalWidth)).toBe(720);
    for (const name of [LABELS[l].prev, LABELS[l].next, LABELS[l].close]) {
      await expect(viewer(page).getByRole("button", { name, exact: true })).toBeVisible();
    }
  });

  test(`the open card viewer has no WCAG 2.2 AA problems, in ${language}`, async ({ page }, testInfo) => {
    test.skip(!isDesktopChrome(testInfo) && testInfo.project.name !== "iphone", "run on desktop Chrome and iPhone");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, FILE, lang);
    await squadCards(page).first().click();
    await expect(viewer(page)).toBeVisible();
    const result = await new AxeBuilder({ page }).include("dialog.squad-dialog").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(result.violations.map(v => `${v.id}: ${v.help} (${v.nodes.map(n => n.target.join(" ")).join(", ")})`)).toEqual([]);
  });
}

test("the previous and next buttons and the arrow keys go through all the cards and wrap round", async ({ page }) => {
  await open(page, FILE);
  await squadCards(page).first().click();
  await expectShowing(page, 0, 0);
  const prev = viewer(page).getByRole("button", { name: "Previous card" });
  const next = viewer(page).getByRole("button", { name: "Next card" });
  await prev.click();
  await expectShowing(page, 13, 0);
  await next.click();
  await expectShowing(page, 0, 0);
  await next.click();
  await expectShowing(page, 1, 0);
  await page.keyboard.press("ArrowRight");
  await expectShowing(page, 2, 0); // on into the next position
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expectShowing(page, 13, 0);
});

test("the card viewer closes with the close button, the Escape key or a tap outside, and can be opened again", async ({ page }) => {
  await open(page, FILE);
  await squadCards(page).nth(4).click();
  await big(page).click(); // tapping the picture itself keeps it open
  await expect(viewer(page)).toBeVisible();
  await viewer(page).getByRole("button", { name: "Close" }).click();
  await expect(viewer(page)).toBeHidden();

  await squadCards(page).nth(5).click();
  await expectShowing(page, 5, 0);
  await page.keyboard.press("Escape");
  await expect(viewer(page)).toBeHidden();

  await squadCards(page).nth(6).click();
  await expectShowing(page, 6, 0);
  await page.mouse.click(3, 3);
  await expect(viewer(page)).toBeHidden();
});

test("the cards can be opened with the keyboard, and focus returns to the card after closing", async ({ page }) => {
  await open(page, FILE);
  const card = squadCards(page).nth(3);
  await card.focus();
  await page.keyboard.press("Enter");
  await expectShowing(page, 3, 0);
  await expect(viewer(page).getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(viewer(page)).toBeHidden();
  await expect(card).toBeFocused();
});

test("the card viewer and its buttons fit on the screen", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, FILE, "ne");
  await squadCards(page).first().click();
  await expect.poll(() => big(page).evaluate(e => e.complete && e.naturalWidth)).toBe(720);
  const out = await viewer(page).evaluate(d => [d, ...d.querySelectorAll("img, button, .squad-count")].filter(e => {
    const r = e.getBoundingClientRect();
    const tooSmall = e.tagName === "BUTTON" && (r.width < 44 || r.height < 44);
    return tooSmall || r.left < -1 || r.top < -1 || r.right > document.documentElement.clientWidth + 1 || r.bottom > innerHeight + 1;
  }).map(e => e.className));
  expect(out).toEqual([]);
  expect(await viewer(page).evaluate(d => d.scrollHeight - d.clientHeight), "no scrolling inside the viewer").toBeLessThanOrEqual(1);
});

test("after switching language the counters, cards and viewer are all in the new language", async ({ page }) => {
  await open(page, FILE);
  await squadCards(page).first().click();
  await expectShowing(page, 0, 0);
  await page.keyboard.press("Escape");
  await page.locator(".lang").first().click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ne");
  await expect(page.locator(".squad-stats:visible")).toHaveCount(1);
  await expect(stats(page).locator(".squad-number")).toHaveText(NE_DIGITS);
  const last = squadCards(page).nth(13);
  await last.scrollIntoViewIfNeeded();
  await expect(last).toHaveCSS("opacity", "1"); // cards hidden when the page loaded still slide in
  await last.click();
  await expectShowing(page, 13, 1);
  await expect(page.getByRole("dialog", { name: LABELS[1].dialog })).toBeVisible();
  await expect(viewer(page).getByRole("button", { name: LABELS[1].close })).toBeVisible();
});

test("each card further down the page slides into view when scrolled to", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page, FILE);
  const last = squadCards(page).nth(13);
  await expect(last).toHaveCSS("opacity", "0");
  for (let i = 0; i < 14; i++) {
    const card = squadCards(page).nth(i);
    await card.scrollIntoViewIfNeeded();
    await expect(card, PLAYERS[i].name).toHaveCSS("opacity", "1");
  }
});

test("visitors who ask for reduced motion see the cards and counts straight away, without animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, FILE);
  await expect(squadCards(page)).toHaveCount(14);
  const state = await page.evaluate(() => ({
    numbers: [...document.querySelectorAll(".squad-stats:not([hidden]) .squad-number")].map(n => n.textContent),
    moving: [...document.querySelectorAll(".squad-card, .squad-stats, .squad-token")].filter(e => e.checkVisibility()).filter(e => {
      const s = getComputedStyle(e);
      return s.opacity !== "1" || s.transform !== "none" || s.animationName !== "none" || e.classList.contains("squad-wait");
    }).length,
  }));
  expect(state).toEqual({ numbers: COUNTS.map(String), moving: 0 });
  await squadCards(page).first().click();
  await expect(viewer(page)).toHaveCSS("animation-name", "none");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("all 14 cards and the four tables still show", async ({ page }) => {
    await page.goto(`/${FILE}`);
    await expect(body(page).locator("table")).toHaveCount(4);
    for (const table of await body(page).locator("table").all()) await expect(table).toBeVisible();
    const images = body(page).locator(".news-posters img");
    await expect(images).toHaveCount(14);
    for (const img of await images.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect(img).toBeVisible();
      await expect(img).toHaveCSS("opacity", "1");
      await expect.poll(() => img.evaluate(e => e.complete && e.naturalWidth)).toBe(720);
    }
    await expect(page.locator(".squad-pitch, .squad-stats, .squad-card, dialog")).toHaveCount(0);
    const collage = page.locator("figure.news-figure img");
    await expect(collage).toBeVisible();
    await expect.poll(() => collage.evaluate(e => e.complete && e.naturalWidth)).toBeGreaterThan(0);
    // Its space is reserved at its real size, so the text does not jump while it loads.
    const size = await collage.evaluate(e => ({ attrs: [+e.getAttribute("width"), +e.getAttribute("height")], natural: [e.naturalWidth, e.naturalHeight], ratio: e.getBoundingClientRect().width / e.getBoundingClientRect().height }));
    expect(size.attrs).toEqual(size.natural);
    expect(size.ratio).toBeCloseTo(size.natural[0] / size.natural[1], 1);
  });
});

// The squad laid out on a football pitch.
const pitchRows = page => page.locator(".squad-pitch:visible .squad-row");
const tokens = page => page.locator(".squad-pitch:visible .squad-token");
// Top of the pitch to the bottom: forwards, midfielders, defenders, goalkeepers.
const LINES = [...SQUAD].reverse();
const indexOfPlayer = p => PLAYERS.findIndex(q => q.file === p[0]);

for (const [l, lang] of [[0, "en"], [1, "ne"]]) {
  const language = l ? "Nepali" : "English";

  test(`shows the 14 players on a half pitch, forwards at the top down to goalkeepers, in ${language}`, async ({ page }) => {
    await open(page, FILE, lang);
    await expect(page.locator(".squad-pitch")).toHaveCount(2);
    await expect(page.locator(".squad-pitch:visible")).toHaveCount(1);
    await expect(pitchRows(page)).toHaveCount(4);
    await expect(pitchRows(page).locator(".squad-line-name")).toHaveText(LINES.map(g => g.heading[l]));
    for (const [i, group] of LINES.entries()) {
      await expect(pitchRows(page).nth(i).locator(".squad-line-name")).toBeVisible();
      const line = pitchRows(page).nth(i).locator(".squad-token");
      await expect(line.locator(".squad-name"), group.heading[0]).toHaveText(group.players.map(p => p[1 + l]));
      for (const [j, p] of group.players.entries()) {
        await expect(line.nth(j)).toHaveAccessibleName(p[1 + l]);
        const face = line.nth(j).locator("img");
        await expect(face).toHaveAttribute("src", `/img/news/nfl-auction-${p[0]}.webp`);
        await expect(face).toHaveAttribute("alt", ""); // the name under it already says who it is
        await expect.poll(() => face.evaluate(e => e.complete && e.naturalWidth), p[1]).toBe(720);
      }
    }
    const tops = await pitchRows(page).evaluateAll(rows => rows.map(r => r.getBoundingClientRect().top));
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    await expect(page.locator("figure.news-figure")).toBeHidden(); // the pitch replaces the collage
  });

  test(`tapping any player on the pitch opens that player's card, in ${language}`, async ({ page }) => {
    await open(page, FILE, lang);
    let n = 0;
    for (const group of LINES) for (const p of group.players) {
      await tokens(page).nth(n++).click();
      await expectShowing(page, indexOfPlayer(p), l);
      await page.keyboard.press("Escape");
      await expect(viewer(page)).toBeHidden();
    }
    expect(n).toBe(14);
  });

  test(`players on the pitch fit the screen without covering each other or splitting names, in ${language}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, FILE, lang);
    await expect(tokens(page)).toHaveCount(14);
    await page.evaluate(() => document.fonts.ready);
    // Each position stays on a single line, even the five defenders on a 320px phone.
    const lineTops = await pitchRows(page).evaluateAll(rows => rows.map(r => new Set([...r.querySelectorAll(".squad-token")].map(t => Math.round(t.getBoundingClientRect().top))).size));
    expect(lineTops, "rows used by each position").toEqual([1, 1, 1, 1]);
    const problems = await page.evaluate(() => {
      const pitch = [...document.querySelectorAll(".squad-pitch")].find(e => e.checkVisibility());
      const box = pitch.getBoundingClientRect();
      const all = [...pitch.querySelectorAll(".squad-token")];
      const out = [];
      if (box.left < -1 || box.right > document.documentElement.clientWidth + 1) out.push("pitch is wider than the screen");
      for (const [i, t] of all.entries()) {
        const a = t.getBoundingClientRect(), name = t.querySelector(".squad-name");
        if (a.width < 44 || a.height < 44) out.push(`too small to tap: ${name.textContent}`);
        for (const e of [t.querySelector(".squad-face"), name]) {
          const r = e.getBoundingClientRect();
          if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) out.push(`off the pitch: ${name.textContent}`);
        }
        for (const u of all.slice(i + 1)) {
          const b = u.getBoundingClientRect();
          if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`overlap: ${name.textContent} and ${u.textContent}`);
        }
        for (const word of name.textContent.matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(name.firstChild, word.index);
          range.setEnd(name.firstChild, word.index + word[0].length);
          if (new Set([...range.getClientRects()].map(r => Math.round(r.top))).size > 1) out.push(`split across lines: ${word[0]}`);
        }
      }
      return out;
    });
    expect(problems).toEqual([]);
  });
}

test("a player on the pitch can be opened with the keyboard, and focus returns to them after closing", async ({ page }) => {
  await open(page, FILE);
  const keeper = tokens(page).filter({ hasText: "Pujan Hona" });
  await keeper.focus();
  await page.keyboard.press("Enter");
  await expectShowing(page, 0, 0);
  await page.keyboard.press("Escape");
  await expect(keeper).toBeFocused();
});

test("switching language swaps the pitch names both ways, and the collage stays hidden", async ({ page }) => {
  await open(page, FILE);
  const keeper = tokens(page).filter({ hasText: /Pujan Hona|पुजन होना/ }).locator(".squad-name");
  await expect(keeper).toHaveText("Pujan Hona");
  await page.locator(".lang").first().click();
  await expect(keeper).toHaveText("पुजन होना");
  await expect(page.locator(".squad-pitch:visible")).toHaveCount(1);
  await expect(page.locator("figure.news-figure")).toBeHidden();
  await tokens(page).filter({ hasText: "पुजन होना" }).click();
  await expectShowing(page, 0, 1);
  await page.keyboard.press("Escape");
  await page.locator(".lang").first().click();
  await expect(keeper).toHaveText("Pujan Hona");
});

test("the pitch is one half: halfway line and centre circle at the top, our goal below the goalkeepers", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, FILE);
  const pitch = page.locator(".squad-pitch:visible");
  const marks = pitch.locator(".squad-mark");
  await expect(marks).toHaveCount(6);
  for (const mark of await marks.all()) {
    await expect(mark).toHaveAttribute("aria-hidden", "true"); // decoration, not read out
    await expect(mark).toHaveCSS("pointer-events", "none");
  }
  const top = locator => locator.evaluate(e => e.getBoundingClientRect().top);
  const bottom = locator => locator.evaluate(e => e.getBoundingClientRect().bottom);
  expect(await bottom(pitch.locator(".squad-mark-circle"))).toBeLessThanOrEqual(await top(pitchRows(page).first()));
  await expect(pitch.locator(".squad-mark-circle")).toHaveCSS("border-top-width", "0px");
  expect(await top(pitch.locator(".squad-mark-goal"))).toBeGreaterThanOrEqual(await bottom(pitchRows(page).last()));
  for (const name of ["box", "goal-area", "goal"]) await expect(pitch.locator(`.squad-mark-${name}`)).toHaveCount(1);
});
