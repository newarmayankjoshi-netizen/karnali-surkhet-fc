// The fixtures on matches.html: the two lists, the calendar view (matches-calendar.js) and the
// "Add to my calendar" file (surkhet-karnali-fixtures.ics, built by scripts/build-fixtures.js).
const { test, expect, ROOT, PUBLIC, LANGS, open, isDesktopChrome } = require("./helpers");
const { default: AxeBuilder } = require("@axe-core/playwright");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

// ---- The facts, written out here so they can't change on the page unnoticed ------------------

const US = "Surkhet Karnali FC";
// Our nine matches: date and kick-off in Nepal, opponent, home?, and the Nepali month and day.
const OURS = [
  ["2027-02-19", 15, "Dhangadhi FC", false, "फागुन", 7],
  ["2027-02-23", 15, "Lalitpur City FC", true, "फागुन", 11],
  ["2027-02-28", 15, "Birgunj Allstars FC", true, "फागुन", 16],
  ["2027-03-06", 18, "Chitwan FC", false, "फागुन", 22],
  ["2027-03-10", 13, "Kathmandu Rayzrs FC", true, "फागुन", 26],
  ["2027-03-17", 13, "Jhapa FC", true, "चैत", 3],
  ["2027-03-23", 13, "Pokhara Thunders FC", false, "चैत", 9],
  ["2027-03-27", 15, "Butwal Lumbini FC", false, "चैत", 13],
  ["2027-03-31", 15, "Dharan Bulls FC", true, "चैत", 17],
].map(([date, hour, them, home, neMonth, neDay]) => ({ date, hour, them, home, neMonth, neDay, teams: home ? [US, them] : [them, US] }));

const CLUBS = {
  "Surkhet Karnali FC": ["surkhet-karnali", "सुर्खेत कर्णाली एफसी"],
  "Dhangadhi FC": ["dhangadhi", "धनगढी एफसी"],
  "Lalitpur City FC": ["lalitpur-city", "ललितपुर सिटी एफसी"],
  "Birgunj Allstars FC": ["birgunj-all-stars", "वीरगन्ज अलस्टार्स एफसी"],
  "Chitwan FC": ["chitwan", "चितवन एफसी"],
  "Kathmandu Rayzrs FC": ["kathmandu-rayzrs", "काठमाडौं रेजर्स एफसी"],
  "Jhapa FC": ["jhapa", "झापा एफसी"],
  "Pokhara Thunders FC": ["pokhara-thunders", "पोखरा थन्डर्स एफसी"],
  "Butwal Lumbini FC": ["butwal-lumbini", "बुटवल लुम्बिनी एफसी"],
  "Dharan Bulls FC": ["dharan-bulls", "धरान बुल्स एफसी"],
};
const crestOf = name => `img/clubs/${CLUBS[name][0]}-crest.webp`;

const DAY = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr"];
const WEEK = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  ne: ["आइत", "सोम", "मंगल", "बुध", "बिही", "शुक्र", "शनि"],
};
// Nepali months (Hamro Patro): 1 Falgun 2083 = 13 February 2027, 1 Chaitra 2083 = 15 March 2027.
const NE_MONTHS = [{ name: "फागुन", start: "2027-02-13", days: 30 }, { name: "चैत", start: "2027-03-15", days: 30 }];
const toNe = s => String(s).replace(/\d/g, d => "०१२३४५६७८९"[d]);
const weekday = date => new Date(date).getUTCDay();
function nepaliDate(date) {
  for (const m of NE_MONTHS) {
    const n = (Date.parse(date) - Date.parse(m.start)) / DAY;
    if (n >= 0 && n < m.days) return { month: m.name, day: n + 1 };
  }
  throw new Error(`${date} is outside the Nepali months listed in this test`);
}

// ---- Reading the lists from the page's HTML --------------------------------------------------

const html = fs.readFileSync(path.join(PUBLIC, "matches.html"), "utf8");
const text = s => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
function readList(ol) {
  return ol.split("</li>").filter(li => li.includes("<li")).map(li => {
    const [, date, clock] = li.match(/datetime="(\d{4}-\d\d-\d\d)T(\d\d:\d\d)\+05:45"/);
    const sides = [...li.matchAll(/<span class="(fx-team[^"]*)"><img src="([^"]+)"[^>]*><span>([^<]+)<\/span><\/span>/g)];
    return {
      date, clock,
      teams: sides.map(s => s[3]), crests: sides.map(s => s[2]), sides: sides.map(s => s[1]),
      en: text(li.match(/<span class="fx-en">([\s\S]*?)<\/small><\/span>/)[1]),
      ne: text(li.match(/<span class="fx-ne" lang="ne">([\s\S]*?)<\/small><\/span>/)[1]),
      time: li.match(/class="fx-time">([^<]+)</)[1],
      label: (li.match(/<span class="fx-ha [^"]*">([^<]+)</) || [])[1],
    };
  });
}
const lists = [...html.matchAll(/<ol class="(fx-list[^"]*)"[^>]*>([\s\S]*?)<\/ol>/g)];
const ours = lists.filter(l => l[1].includes("fx-ours")).flatMap(l => readList(l[2]));
const columns = lists.filter(l => !l[1].includes("fx-ours")).map(l => readList(l[2]));
const all = columns.flat();

test.describe("fixture facts", () => {
  test.beforeEach(({}, testInfo) => test.skip(!isDesktopChrome(testInfo), "file checks run once"));

  test("our nine matches have the right date, kick-off, opponent and home or away label", () => {
    expect(ours.map(m => [m.date, m.clock, ...m.teams, m.label]))
      .toEqual(OURS.map(m => [m.date, `${m.hour}:00`, ...m.teams, m.home ? "Home game" : "Away game"]));
    expect(ours.filter(m => m.label === "Home game")).toHaveLength(5);
    expect(ours.filter(m => m.label === "Away game")).toHaveLength(4);
    // The home team is always listed first, and our side is highlighted.
    for (const m of ours) expect(m.sides.map(s => s.includes("fx-us")), m.date).toEqual(m.teams.map(t => t === US));
  });

  test("the full list has 45 matches: every club plays every other club exactly once, never twice in a day", () => {
    expect(all).toHaveLength(45);
    expect([...new Set(all.flatMap(m => m.teams))].sort()).toEqual(Object.keys(CLUBS).sort());
    const pairs = all.map(m => [...m.teams].sort().join(" v "));
    expect(pairs.filter((p, i) => pairs.indexOf(p) !== i), "pairs listed twice").toEqual([]);
    for (const m of all) expect(m.teams[0], m.date).not.toBe(m.teams[1]);
    const clubDays = all.flatMap(m => m.teams.map(t => `${t} on ${m.date}`));
    expect(clubDays.filter((c, i) => clubDays.indexOf(c) !== i), "clubs playing twice in a day").toEqual([]);
    const slots = all.map(m => `${m.date}T${m.clock}`);
    expect([...slots].sort(), "in date order").toEqual(slots);
  });

  test("our matches are identical in both lists", () => {
    const pick = m => ({ date: m.date, clock: m.clock, time: m.time, teams: m.teams, crests: m.crests, en: m.en, ne: m.ne });
    expect(all.filter(m => m.teams.includes(US)).map(pick)).toEqual(ours.map(pick));
  });

  test("the English date, Nepali date and time shown match each match's real date", () => {
    for (const m of [...ours, ...all]) {
      const where = `${m.date} ${m.teams.join(" v ")}`;
      const [, month, day] = m.date.split("-").map(Number);
      const ne = nepaliDate(m.date);
      expect(m.en, where).toBe(`${day} ${MONTHS[month - 1]} ${WEEK.en[weekday(m.date)]}`);
      expect(m.ne, where).toBe(`${toNe(ne.day)} ${ne.month} ${WEEK.ne[weekday(m.date)]}`);
      expect(["1:00 PM", "3:00 PM", "6:00 PM"], where).toContain(m.time);
      expect(m.clock, where).toBe(`${parseInt(m.time, 10) + 12}:00`);
    }
    // The Nepali dates written out for our matches agree with the same conversion.
    for (const m of OURS) expect(nepaliDate(m.date), m.date).toEqual({ month: m.neMonth, day: m.neDay });
  });

  test("the three parts of the full list hold the dates their headings say", () => {
    expect([...html.matchAll(/<h3>([^<]+)<\/h3><ol class="fx-list">/g)].map(m => m[1]))
      .toEqual(["13 February to 2 March", "3 to 19 March", "20 March to 4 April"]);
    expect(columns.map(c => [c[0].date, c.at(-1).date]))
      .toEqual([["2027-02-13", "2027-03-02"], ["2027-03-03", "2027-03-19"], ["2027-03-20", "2027-04-04"]]);
  });

  test("every club always has its own crest, and the file exists", () => {
    for (const m of [...ours, ...all]) expect(m.crests, `${m.date} ${m.teams.join(" v ")}`).toEqual(m.teams.map(crestOf));
    for (const name of Object.keys(CLUBS)) expect(fs.existsSync(path.join(PUBLIC, crestOf(name))), crestOf(name)).toBe(true);
  });
});

// ---- The lists in the browser ----------------------------------------------------------------

const fixtures = page => page.locator(".fixtures");
const listButton = (page, lang = "en") => page.locator(".fx-switch").getByRole("button", { name: lang === "ne" ? "सूची" : "List", exact: true });
const calendarButton = (page, lang = "en") => page.locator(".fx-switch").getByRole("button", { name: lang === "ne" ? "पात्रो" : "Calendar", exact: true });

/** Things inside the fixtures panel that stick out of the screen or have their text cut off. */
const layoutProblems = page => page.evaluate(() => {
  const w = document.documentElement.clientWidth;
  const out = [];
  for (const e of document.querySelectorAll(".fixtures, .fixtures *")) {
    const r = e.getBoundingClientRect(), css = getComputedStyle(e);
    // Skip hidden things and text kept only for screen readers.
    if (r.width <= 1 || r.height <= 1) continue;
    const name = `${e.tagName}.${e.className} "${e.textContent.trim().slice(0, 30)}"`;
    if (r.left < -1 || r.right > w + 1) out.push(`past the screen edge: ${name}`);
    if (css.display !== "inline" && e.tagName !== "TD" && e.scrollWidth > e.clientWidth + 2) out.push(`text cut off: ${name}`);
    const cell = e.closest("td");
    if (cell && e !== cell) {
      const c = cell.getBoundingClientRect();
      if (r.left < c.left - 1 || r.right > c.right + 1 || r.bottom > c.bottom + 1) out.push(`outside its day: ${name}`);
    }
  }
  return out;
});

for (const lang of LANGS) {
  const words = lang === "ne" ? "Nepali" : "English";

  test(`the list shows our nine matches, home team first, in ${words}`, async ({ page }) => {
    await open(page, "matches.html", lang);
    const rows = page.locator(".fx-ours > li");
    await expect(rows).toHaveCount(9);
    const times = { 13: "दिउँसो १:०० बजे", 15: "दिउँसो ३:०० बजे", 18: "साँझ ६:०० बजे" };
    for (const [i, m] of OURS.entries()) {
      const row = rows.nth(i);
      await expect(row.locator(".fx-team > span")).toHaveText(m.teams.map(t => lang === "ne" ? CLUBS[t][1] : t));
      await expect(row.locator(".fx-time")).toHaveText(lang === "ne" ? times[m.hour] : `${m.hour - 12}:00 PM`);
      await expect(row.locator(".fx-ha")).toHaveText(lang === "ne" ? (m.home ? "घरेलु खेल" : "अवे खेल") : (m.home ? "Home game" : "Away game"));
      await expect(row.locator(lang === "ne" ? ".fx-ne" : ".fx-en")).toBeVisible();
      await expect(row.locator(lang === "ne" ? ".fx-en" : ".fx-ne")).toBeHidden();
    }
  });

  test(`opening "See all 45 first leg matches" shows them all, translated, fitting the screen, in ${words}`, async ({ page }) => {
    await open(page, "matches.html", lang);
    const more = page.locator("details.fx-all");
    await expect(more.locator("li").first()).toBeHidden();
    await more.locator("summary").click();
    await expect(more.locator("li:visible")).toHaveCount(45);
    await expect(more.locator(".fx-hint")).toHaveText(lang === "ne" ? "घरेलु टोलीको नाम पहिले दिइएको छ।" : "The home team is listed first.");
    if (lang === "ne") expect(await fixtures(page).innerText(), "English left in the Nepali fixtures").not.toMatch(/[A-Za-z]{2,}/);
    expect(await layoutProblems(page)).toEqual([]);
  });

  // ---- Calendar view -------------------------------------------------------------------------

  test(`the calendar shows the right opponent, time and home or away on each match day, in ${words}`, async ({ page }) => {
    await open(page, "matches.html", lang);
    await calendarButton(page, lang).click();
    await expectCalendar(page, lang);
  });

  test(`the calendar fits the screen with nothing cut off, in ${words}`, async ({ page }) => {
    await open(page, "matches.html", lang);
    await calendarButton(page, lang).click();
    await expect(page.locator("#fx-calendar .fx-match")).toHaveCount(9);
    expect(await layoutProblems(page)).toEqual([]);
    for (const b of await page.locator(".fx-switch button").all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
  });

  test(`the calendar and the full list have no accessibility problems (WCAG 2.2 AA), in ${words}`, async ({ page }, testInfo) => {
    test.skip(!["desktop-chrome", "small-phone"].includes(testInfo.project.name), "one wide and one narrow screen");
    await open(page, "matches.html", lang);
    await calendarButton(page, lang).click();
    await page.locator("details.fx-all summary").click();
    await expect(page.locator("#fx-calendar .fx-match")).toHaveCount(9);
    const result = await new AxeBuilder({ page }).include(".fixtures").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(result.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(", ")}`)).toEqual([]);
  });
}

/** Checks the whole calendar: both months, every day number, and the nine matches on their days. */
async function expectCalendar(page, lang) {
  const ne = lang === "ne";
  await expect(page.locator("#fx-calendar caption")).toHaveText(ne ? ["फागुन २०८३", "चैत २०८३"] : ["February 2027", "March 2027"]);
  const months = await page.locator("#fx-calendar .fx-month").evaluateAll(tables => tables.map(t => ({
    week: [...t.querySelectorAll("th")].map(th => th.textContent),
    days: [...t.querySelectorAll("tbody td")].flatMap((td, i) => td.classList.contains("fx-blank") ? [] : [{ column: i % 7, day: td.querySelector(".fx-day").textContent }]),
    matches: [...t.querySelectorAll(".fx-match")].map(td => ({
      column: td.cellIndex, day: td.querySelector(".fx-day").textContent, them: td.querySelector(".fx-opponent").textContent,
      crest: td.querySelector("img").getAttribute("src"), time: td.querySelector(".fx-ko").textContent, place: td.querySelector(".fx-ha").textContent,
    })),
  })));
  const starts = ne ? NE_MONTHS : [{ start: "2027-02-01", days: 28 }, { start: "2027-03-01", days: 31 }];
  const digits = n => ne ? toNe(n) : String(n);
  for (const [i, { start, days }] of starts.entries()) {
    const first = Date.parse(start);
    expect(months[i].week).toEqual(WEEK[lang]);
    // Every day of the month, under the right weekday.
    expect(months[i].days).toEqual(Array.from({ length: days }, (_, n) => ({ column: new Date(first + n * DAY).getUTCDay(), day: digits(n + 1) })));
    const expected = OURS.filter(m => Date.parse(m.date) >= first && Date.parse(m.date) < first + days * DAY);
    expect(months[i].matches).toEqual(expected.map(m => ({
      column: weekday(m.date),
      day: digits(ne ? m.neDay : Number(m.date.slice(8))),
      them: ne ? CLUBS[m.them][1] : m.them,
      crest: crestOf(m.them),
      time: ne ? `${toNe(m.hour - 12)} बजे` : `${m.hour - 12} PM`,
      place: ne ? (m.home ? "घरेलु" : "अवे") : (m.home ? "Home" : "Away"),
    })));
  }
  await expect(page.locator("#fx-calendar .fx-match")).toHaveCount(9);
  for (const img of await page.locator("#fx-calendar .fx-match img").all()) await expect.poll(() => img.evaluate(i => i.naturalWidth)).toBeGreaterThan(0);
}

test("the List and Calendar buttons swap the view and say which one is on", async ({ page }) => {
  await open(page, "matches.html");
  const list = page.locator(".fx-ours"), calendar = page.locator("#fx-calendar");
  const expectView = async showing => {
    await expect(listButton(page)).toHaveAttribute("aria-pressed", String(showing === "list"));
    await expect(calendarButton(page)).toHaveAttribute("aria-pressed", String(showing === "calendar"));
    await expect(list).toBeVisible({ visible: showing === "list" });
    await expect(calendar).toBeVisible({ visible: showing === "calendar" });
  };
  await expect(page.getByRole("group", { name: "Our matches" })).toBeVisible();
  await expectView("list");
  await calendarButton(page).click();
  await expectView("calendar");
  // Pressing it again changes nothing, and never doubles the calendar.
  await calendarButton(page).click();
  await expectView("calendar");
  await expect(calendar.locator(".fx-month")).toHaveCount(2);
  await listButton(page).click();
  await expectView("list");
  // From the keyboard too.
  await calendarButton(page).focus();
  await page.keyboard.press("Enter");
  await expectView("calendar");
});

test("switching language while the calendar is open redraws it in that language, and back again", async ({ page }) => {
  await open(page, "matches.html");
  await calendarButton(page).click();
  await expectCalendar(page, "en");
  for (const lang of ["ne", "en"]) {
    await page.locator(".lang").first().click();
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expectCalendar(page, lang);
    await expect(calendarButton(page, lang)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".fx-ours")).toBeHidden();
  }
});

test("every crest in the lists loads", async ({ page }) => {
  await open(page, "matches.html");
  await page.locator("details.fx-all summary").click();
  const images = page.locator(".fixtures ol img");
  await expect(images).toHaveCount(108); // two per match, 9 + 45 matches
  await images.evaluateAll(imgs => imgs.forEach(i => { i.loading = "eager"; }));
  await expect.poll(() => images.evaluateAll(imgs => imgs.filter(i => !i.naturalWidth).map(i => i.getAttribute("src")))).toEqual([]);
});

test.describe("fixtures without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the list shows, with no List / Calendar switch that wouldn't work, and the calendar file can still be saved", async ({ page }) => {
    await page.goto("/matches.html");
    await expect(page.locator(".fx-ours > li:visible")).toHaveCount(9);
    await expect(page.locator(".fx-switch")).toBeHidden();
    await expect(page.locator("#fx-calendar")).toBeHidden();
    await expect(page.locator(".fx-save a")).toHaveAttribute("href", "surkhet-karnali-fixtures.ics");
  });
});

// ---- "Add to my calendar" --------------------------------------------------------------------

/** Remembers whether the page-change cover (lang.js) ever appeared. It is added as a link is clicked. */
const watchCover = page => page.evaluate(() => {
  window.__covered = false;
  new MutationObserver(() => { if (document.body.classList.contains("is-nav-delay")) window.__covered = true; })
    .observe(document.body, { attributes: true, attributeFilter: ["class"] });
});

for (const lang of LANGS) {
  test(`Add to my calendar downloads the file and the page stays usable (${lang})`, async ({ page }) => {
    await open(page, "matches.html", lang);
    await watchCover(page);
    const link = page.locator(".fx-save a");
    await expect(link).toHaveText(lang === "ne" ? "मेरो पात्रोमा थप्नुहोस्" : "Add to my calendar");
    const download = page.waitForEvent("download");
    await link.click();
    expect((await download).suggestedFilename()).toBe("surkhet-karnali-fixtures.ics");
    // The page-change cover waits for a new page, which a download never opens.
    await calendarButton(page, lang).click();
    await expect(page.locator("#fx-calendar .fx-match")).toHaveCount(9);
    expect(await page.evaluate(() => window.__covered), "the page-change cover appeared").toBe(false);
    await expect(page.locator("body")).not.toHaveClass(/is-nav-delay/);
  });
}

test("links to calendar, PDF and ZIP files never show the page-change cover, but page links do", async ({ page }) => {
  await open(page, "matches.html");
  // "204 No Content" keeps the browser on this page, as a download does.
  await page.route("**/cover-test/**", r => r.fulfill({ status: 204 }));
  await watchCover(page);
  await page.evaluate(() => {
    for (const name of ["a.ics", "a.pdf", "a.ZIP", "a.pdf?v=2", "a.html"]) {
      const a = Object.assign(document.createElement("a"), { href: `/cover-test/${name}`, textContent: name });
      a.style.display = "block";
      document.querySelector(".fx-save").append(a);
    }
  });
  for (const name of ["a.ics", "a.pdf", "a.ZIP", "a.pdf?v=2"]) {
    const asked = page.waitForRequest(r => r.url().endsWith(`/cover-test/${name}`));
    await page.getByRole("link", { name, exact: true }).click();
    await asked;
    expect(await page.evaluate(() => window.__covered), name).toBe(false);
  }
  await page.getByRole("link", { name: "a.html", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__covered)).toBe(true);
});

test("ordinary page links still open their page", async ({ page }) => {
  await open(page, "matches.html");
  await page.locator(".foot a[href='club.html']").click();
  await expect(page).toHaveURL(/club(\.html)?$/);
});

test.describe("the calendar file", () => {
  test.beforeEach(({}, testInfo) => test.skip(!isDesktopChrome(testInfo), "file checks run once"));
  const ICS = path.join(PUBLIC, "surkhet-karnali-fixtures.ics");

  test("is up to date with the matches page (if not: npm run build:fixtures)", () => {
    expect(execFileSync(process.execPath, [path.join(ROOT, "scripts/build-fixtures.js"), "--check"], { encoding: "utf8" })).toContain("(9 matches)");
  });

  test("the up-to-date check fails when a match changes, and rebuilding fixes it", () => {
    // On a temporary copy, never the real files.
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ksfc-fixtures-"));
    try {
      for (const d of ["scripts", "public"]) fs.mkdirSync(path.join(dir, d));
      const script = path.join(dir, "scripts/build-fixtures.js"), copy = path.join(dir, "public/surkhet-karnali-fixtures.ics");
      fs.copyFileSync(path.join(ROOT, "scripts/build-fixtures.js"), script);
      fs.copyFileSync(ICS, copy);
      fs.writeFileSync(path.join(dir, "public/matches.html"), html.replaceAll("2027-02-19T15:00", "2027-02-20T18:00"));
      const run = (...args) => execFileSync(process.execPath, [script, ...args], { encoding: "utf8", stdio: "pipe" });
      expect(() => run("--check")).toThrow(/out of date/);
      run();
      expect(run("--check")).toContain("up to date");
      const built = fs.readFileSync(copy, "utf8");
      expect(built).toContain("DTSTART:20270220T121500Z");
      // The calendar format needs Windows line endings throughout.
      expect(built.replaceAll("\r\n", "")).not.toMatch(/[\r\n]/);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });

  test("is served as a calendar with our nine matches at the right moment anywhere in the world", async ({ request }) => {
    const res = await request.get("/surkhet-karnali-fixtures.ics");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toMatch(/^text\/calendar\b/);
    const raw = await res.text();
    expect(raw.replaceAll("\r\n", ""), "every line must end with CRLF").not.toMatch(/[\r\n]/);
    expect(raw).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n[\s\S]*\r\nEND:VCALENDAR\r\n$/);
    for (const line of raw.split("\r\n")) expect(Buffer.byteLength(line), line).toBeLessThanOrEqual(75);

    const events = raw.replaceAll("\r\n ", "").split("BEGIN:VEVENT\r\n").slice(1);
    const field = (e, name) => e.match(new RegExp(`^${name}:(.*)\r$`, "m"))[1];
    // Nepal is 5 hours 45 minutes ahead of UTC.
    const utc = (m, hours) => new Date(Date.parse(`${m.date}T${m.hour}:00:00+05:45`) + hours * 3_600_000).toISOString().replace(/[-:]|\.000/g, "");
    expect(events.map(e => [field(e, "DTSTART"), field(e, "DTEND"), field(e, "SUMMARY"), field(e, "DESCRIPTION").split(" in Nepal")[0]]))
      .toEqual(OURS.map(m => [utc(m, 0), utc(m, 2), m.teams.join(" v "), `${m.home ? "Home" : "Away"} game. Kick-off ${m.hour - 12}:00 PM`]));
    // One worked example, so a mistake in the sum above can't hide: 3:00 PM in Nepal = 09:15 UTC.
    expect(field(events[0], "DTSTART")).toBe("20270219T091500Z");
    expect(new Set(events.map(e => field(e, "UID"))).size, "each match needs its own ID").toBe(9);
  });
});

test.describe("matches-calendar.js loading", () => {
  test.beforeEach(({}, testInfo) => test.skip(!isDesktopChrome(testInfo), "file checks run once"));

  test("is loaded only on the matches page, once, with a ?v= version, before lang.js", () => {
    const pages = fs.readdirSync(PUBLIC, { recursive: true }).map(f => f.replaceAll("\\", "/")).filter(f => f.endsWith(".html"));
    expect(pages).toContain("news/new-visual-identity.html");
    for (const file of pages) {
      const page = fs.readFileSync(path.join(PUBLIC, file), "utf8");
      const tags = page.match(/<script[^>]*matches-calendar\.js[^>]*>/g) || [];
      if (file !== "matches.html") { expect(tags, `${file} should not load matches-calendar.js`).toEqual([]); continue; }
      expect(tags, file).toHaveLength(1);
      expect(tags[0], file).toMatch(/src="matches-calendar\.js\?v=[^"]+"/);
      expect(page.indexOf("matches-calendar.js?v="), "it must hear lang.js's language event").toBeLessThan(page.indexOf('src="lang.js'));
    }
  });
});
