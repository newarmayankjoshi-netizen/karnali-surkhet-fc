#!/usr/bin/env node
/*
 * Builds public/surkhet-karnali-fixtures.ics (the "Add to my calendar" file) from the
 * "Our matches" list in public/matches.html.
 *   npm run build:fixtures              write the file
 *   node scripts/build-fixtures.js --check   fail if the file is out of date
 * Times are written in UTC, so they're right on phones anywhere in the world.
 * When a published match changes, raise SEQUENCE and STAMP so calendars accept the newer copy.
 */
const fs = require("node:fs");
const path = require("node:path");

const PUBLIC = path.join(__dirname, "..", "public");
const OUT = path.join(PUBLIC, "surkhet-karnali-fixtures.ics");
const PAGE = "https://karnalisurkhetfc.com/matches.html";
const STAMP = "20270102T000000Z";
const SEQUENCE = 1;

const html = fs.readFileSync(path.join(PUBLIC, "matches.html"), "utf8");
const ours = html.match(/<ol class="fx-list fx-ours"[^>]*>([\s\S]*?)<\/ol>/);
if (!ours) throw new Error("matches.html: can't find the Our matches list");

const utc = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, "");
const esc = (s) => s.replace(/[\\;,]/g, "\\$&");
// Calendar files allow at most 75 bytes a line; longer ones continue after a space.
const fold = (line) => line.replace(/^(.{73})(?=.)/, "$1\r\n ").replace(/(\r\n .{72})(?=.)/g, "$1\r\n ");

const events = ours[1].split("</li>").filter((li) => li.includes("<li>")).map((li) => {
  const when = li.match(/datetime="([^"]+)"/)[1];
  const teams = [...li.matchAll(/class="fx-team[^"]*"><img[^>]*><span>([^<]+)<\/span>/g)].map((m) => m[1]);
  const time = li.match(/class="fx-time">([^<]+)</)[1];
  const venue = li.match(/class="fx-venue">([^<]+)</)[1];
  const start = Date.parse(when);
  const game = li.includes("fx-ha-home") ? "Home game" : "Away game";
  if (teams.length !== 2 || Number.isNaN(start)) throw new Error(`matches.html: can't read this match: ${li}`);
  const id = teams.join("-v-").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return ["BEGIN:VEVENT", `UID:2027-leg1-${id}@karnalisurkhetfc.com`, `DTSTAMP:${STAMP}`, `SEQUENCE:${SEQUENCE}`,
    `DTSTART:${utc(start)}`, `DTEND:${utc(start + 2 * 3600000)}`, `SUMMARY:${esc(teams.join(" v "))}`,
    `LOCATION:${esc(venue)}`,
    `DESCRIPTION:${esc(`${game}. Kick-off ${time} in Nepal. Dates, times and venues may change, so check ${PAGE}`)}`, `URL:${PAGE}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT2H", `DESCRIPTION:${esc(teams.join(" v "))}`, "END:VALARM", "END:VEVENT"];
});
if (!events.length) throw new Error("matches.html: no matches found");

const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Surkhet Karnali FC//Fixtures//EN", "CALSCALE:GREGORIAN",
  "METHOD:PUBLISH", "X-WR-CALNAME:Surkhet Karnali FC", ...events.flat(), "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";

if (process.argv.includes("--check")) {
  // Git may change the line endings, so compare the text only.
  const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8").replace(/\r?\n/g, "\r\n") : "";
  if (now !== ics) { console.error("surkhet-karnali-fixtures.ics is out of date: run npm run build:fixtures"); process.exit(1); }
  console.log(`Calendar file is up to date (${events.length} matches).`);
} else {
  fs.writeFileSync(OUT, ics);
  console.log(`Wrote surkhet-karnali-fixtures.ics (${events.length} matches).`);
}
