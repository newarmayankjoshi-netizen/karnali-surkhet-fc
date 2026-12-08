# Automated tests

Run everything (website + contact form server), about 5 minutes:

```
npm test
```

These run automatically before every `git push` (`.githooks/pre-push`) and every `firebase deploy` (`predeploy` in `firebase.json`). If any test fails, the push or deploy is cancelled.

After a deploy, check the real website:

```
npm run test:live
```

## First-time setup on a new computer

```
npm install                       # also turns on the pre-push check
npx playwright install chromium webkit
npm --prefix functions install
```

## What's tested

| File | What it checks |
|---|---|
| `pages.spec.js` | Every page in `sitemap.xml` + the 404 page, in English and Nepali, on 7 devices: loads, no errors, fits the screen, no broken images, club name not cut off, tap targets big enough |
| `navigation.spec.js` | Mobile menu, language switching, 404 page on deep links |
| `contact.spec.js` | Contact form: Cloudflare check, sending, every error message, Google Analytics events (incl. the club email `contact_click`, English and Nepali), no personal data sent to Google; the page shows only the club administration contact (no team members' emails or WhatsApp numbers) and its email links go to admin@ in both languages; the club administration card layout (desktop: as wide as the form, email / social links / button side by side with the button on the right; 900px and below: stacked, no sideways scrolling), English and Nepali |
| `partners.spec.js` | Become a partner (6 Dec 2026): the partner page's sections in English and Nepali, everything on it translated (incl. form options and messages), the form fits phones; the budget list follows the country (Nepal NPR, Australia AUD, everywhere else USD, only one list enabled, choice reset to "To be discussed" when the currency changes); sending (exact data sent, defaults, sent / sent without confirmation / duplicate / limited / error / Cloudflare messages in both languages, consent and required fields); Google Analytics `generate_lead` with partnership type and market only, never personal details; the gold header button after Owners and the footer link on every page (root paths on the 404 page and news pages, works from a deep 404), desktop menu on one row clear of the language button at 1241–1300px (English and Nepali); homepage third hero button and partner section |
| `consent.spec.js` | Google Analytics setup on every page, EU/UK consent banner by time zone, accept/decline remembered, Cookie settings button, declining removes existing Google Analytics cookies |
| `accessibility-and-legal.spec.js` | WCAG 2.2 AA (axe) on every page in both languages; privacy notice and terms contain what the law requires (incl. the exact Facebook/Instagram/TikTok links sentence naming Meta's and TikTok's privacy practices, in English and Nepali (8 Dec 2026), the briefly kept hashed IP address used to limit form submissions, English + Nepali, matching Last updated dates, currently 8 December 2026 / ८ डिसेम्बर २०२६, and sitemap lastmod 2026-12-08 for privacy.html); legal pages fully translated |
| `social.spec.js` | Facebook, Instagram and TikTok (8 Dec 2026) links in every page footer and on the contact page (address, order, new tab with `noopener noreferrer`, hidden icon, screen reader names, Nepali फेसबुक / इन्स्टाग्राम / टिकटक, fits small phones, each link only as wide as its icon and name); in the HTML of every published page, a TikTok link right after every Instagram link with the same safe attributes and no other TikTok address (embeds, CDN, another account); club details for search engines (JSON-LD, incl. all three addresses in `sameAs`) |
| `security.spec.js` | Only `public/` is published (6 Dec 2026): `firebase.json` `hosting.public` is exactly `public`; `public/` holds only website file types (html, js, css, webp, png, jpg, svg, woff2, xml, txt; the only txt files are robots.txt, security.txt and `fonts/OFL.txt`) and no .md, .json, .rules, .log, .env, node_modules, functions, tests or scripts; the local server returns the 404 page for repo files (firebase.json, CLAUDE.md, package.json, firestore.rules, functions/, scripts/, news-src/) and for path traversal (`/../`, `/%2e%2e/`, `..%2f`, sent raw so nothing tidies the path first). Security headers, strict Content Security Policy, no inline scripts (JSON-LD data allowed and must be valid), private files never published, security.txt valid, no personal email addresses, phone numbers, `tel:` or WhatsApp contact links on any published page (raw HTML incl. reversed contact details, and after scripts run in English and Nepali; only the club address and news share buttons allowed), no unexpected outside services (social sites are links only: no Facebook, Instagram or TikTok scripts, pixels, embeds, iframes or CDN files in the pages or the CSP, and the browser makes no request to them on any page in English, or on the home and contact pages in Nepali), self-hosted font, Firestore rules deny all access, are deployed from `firebase.json` and are not published |
| `countdown.spec.js` | League kick-off countdown on the Matches page: exact days/hours/minutes/seconds for a given moment (fake clock), counts to midnight Nepal time whatever the visitor's time zone, ticking, the "under way" message after kick-off, Nepali digits and Bikram Sambat date, language switching, screen reader timer, kick-off date still shown without JavaScript, fits small phones, `countdown.js` loaded only on Matches and published |
| `owners.spec.js` | Owners page: Digen Shrestha's bio does not name his company (Nepatop / Nepal Hilltop) anywhere on the page in English or Nepali, and the bio is translated when switching to Nepali |
| `news.spec.js` | News list (newest first, featured card, all cards the same size on every device with the featured one no wider than the rest (also after filtering, English and Nepali), category filters with `?category=` (on a made-up list and on the real articles), empty message, works without JavaScript), article pages (content, English/Nepali switch incl. title/date/photo description, share links, search/social preview details and JSON-LD, nothing missing from the `/news/` subfolder, fits phones), `share` Google Analytics event (not counted as a contact click), News link in every header/footer, news pages published and `news-src/` not, sitemap entries; the head coach article in detail (Coaching staff filter, English/Nepali with its Bikram Sambat date, share picture, real image sizes); the Nepal Football League / Xtreme Energy Drink partnership article (8 Dec 2026) in detail: newest and featured, Club announcements filter and `?category=club`, English and Nepali (BS dates २०८३ मंसिर २२ / मंसिर २१ / फागुन १, amount ९६ करोड ५ लाख), 1200 × 630 share picture, the poster at its real 450 × 593 size, and the facts written out in the test so they cannot change unnoticed (Rs 96.05 crore (Rs 960.5 million), five years, signed 7 December 2026, kick-off 13 February 2027) |
| `build-news.test.js` | (plain Node, `npm run test:news-build`) the news build: generated pages are up to date (`build-news.js --check`), every bad-article case is refused without writing anything, Markdown subset, each template builds once filled in. Runs on a temporary copy with the same layout (`scripts/`, `news-src/`, `public/`), never the real files |
| `image-metadata.test.js` | (plain Node, `npm run test:images`) every published image (everything in `public/`, Firebase ignore rules applied) is free of personal and account details: no `pdf:Author` or Canva data (also inside an SVG's C2PA manifest); XMP only if it holds nothing but the AI label (the xpacket / x:xmpmeta / rdf:RDF / rdf:Description wrapper and `Iptc4xmpExt:DigitalSourceType` set to an IPTC digital source type; any other property, ID, tool name, comment or text fails, e.g. Canva's dc:creator, xmp:CreatorTool and document IDs, and so does unreadable XMP); no C2PA assertions that can name a person (CreativeWork author, CAWG identity/metadata, stds.exif, stds.iptc); no personal Exif fields (author, copyright, owner, serial numbers, GPS, comments); no JPEG comments, Photoshop/IPTC-IIM blocks, PNG text chunks, other SVG `<metadata>` or Inkscape file names. **AI labels are kept (club decision, 8 Dec 2026):** C2PA content credentials (`c2pa`, `jumbf`, incl. SVG `<c2pa:manifest>`) and AI markers (ChatGPT, OpenAI, Anthropic, IPTC algorithmicMedia) are allowed, and the test requires the trainedAlgorithmicMedia label on the two Xtreme partnership images, the C2PA manifest in `img/pattern.svg`, and that `news-src/ai-label.xmp` holds only the label. Harmless Exif like colour space is allowed. Fix with `magick <file> -strip <file>`, adding `-profile news-src/ai-label.xmp` for an AI-made image (SVG: edit `<metadata>` by hand) |
| `review-gate.test.js` | (plain Node, `npm run test:gate`) the code review hook blocks real pushes/deploys but not commands that only mention them |
| `live/live.spec.js` | (`npm run test:live`) the real deployed site (pages from `public/sitemap.xml`; private files incl. `/firestore.rules` and `/functions/client-limit.js` return 404) |
| `functions/test/` | Contact and partner form server: input checks, Cloudflare verification (separate action per form), rate limits; the per-client limit before Cloudflare (`client-limit.test.js`: 6 tries per client and 120 per instance a minute, window reset, max tracked clients, which address is used: the second-to-last X-Forwarded-For entry, or the only entry, then req.ip (measured live 6 Dec 2026: through Firebase Hosting the header is always `<visitor>,<Google proxy>` with no space and a proxy address that varies, and Hosting drops any X-Forwarded-For the visitor sends; a direct Cloud Run call gets `<what the caller sent>,<caller>` or just `<caller>`), so the same visitor keeps one key while the proxy changes, two visitors through the same proxy get separate allowances, direct callers faking the first entry are bounded by the per-instance cap, an extra leading entry does not help, fastly-client-ip is ignored, 64-character cap, only hashed keys kept; a flooding client gets 429 after 6 tries while another visitor still gets through; `/api/contact/config?headers=1` returns only the site key, as the temporary header echo is gone); partner enquiries (`partner-enquiry.test.js`): validation, budget per currency, club email content, acknowledgement repeats nothing the visitor typed, acknowledgement failure still counts as sent, contact form unchanged |

Devices: desktop Chrome, desktop Safari, laptop, tablet, iPhone, Android, 320px phone.

## How the tests stay safe

`helpers.js` fakes the outside world: Google Analytics is blocked, Cloudflare Turnstile is a stand-in, and the contact and partner form APIs (`/api/contact`, `/api/partner`) are answered by the test. Tests never send real emails or analytics data. `server.js` serves the site like Firebase does: only the `public/` folder named in `firebase.json`, with the real headers and ignore rules from it, and never anything outside `public/`.

## Where files are

The website is in `public/`; everything else (tests, scripts, `functions/`, `news-src/`, `firebase.json`, docs) stays at the repo root and is never published. In tests, use `PUBLIC` (from `helpers.js` or `server.js`) for site files such as pages, `sitemap.xml`, scripts and images, and `ROOT` for repo files such as `firebase.json`, `firestore.rules` and `news-src/`.

Every test also fails if the page throws a JavaScript error or the browser blocks something because of the Content Security Policy.

## Adding tests

- **New news article**: add it to `news-src/articles/` and run `npm run build:news` (see `news-src/README.md`); the build adds it to `sitemap.xml`, so it is tested like any page.
- **New image**: put it in `public/` (usually `public/img/`) and strip its metadata before adding it (`magick <file> -strip <file>`, especially Canva exports); for an AI-made image, add the AI label back in the same command (`magick <in> -strip -profile news-src/ai-label.xmp <out>`, see CLAUDE.md lesson 21). `image-metadata.test.js` fails if personal or account details remain.
- **New page**: put it in `public/` and add it to `public/sitemap.xml`. It's then tested automatically on every device and in both languages.
- **New feature**: add a `*.spec.js` file here using `const { test, expect, open } = require("./helpers")`.
- See failures in detail: `npm run test:report`.
