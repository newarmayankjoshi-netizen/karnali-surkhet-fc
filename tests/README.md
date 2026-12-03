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
| `contact.spec.js` | Contact form: Cloudflare check, sending, every error message, Google Analytics events, no personal data sent to Google |
| `consent.spec.js` | Google Analytics setup on every page, EU/UK consent banner by time zone, accept/decline remembered, Cookie settings button, declining removes existing Google Analytics cookies |
| `accessibility-and-legal.spec.js` | WCAG 2.2 AA (axe) on every page in both languages; privacy notice and terms contain what the law requires (incl. Facebook/Instagram/Meta links, English + Nepali, matching Last updated dates); legal pages fully translated |
| `social.spec.js` | Facebook/Instagram links in every page footer and on the contact page (address, new tab, screen reader names, Nepali, fits small phones, each link only as wide as its icon and name); club details for search engines (JSON-LD) |
| `security.spec.js` | Security headers, strict Content Security Policy, no inline scripts (JSON-LD data allowed and must be valid), private files never published, security.txt valid, no unexpected outside services, self-hosted font |
| `review-gate.test.js` | (plain Node, `npm run test:gate`) the code review hook blocks real pushes/deploys but not commands that only mention them |
| `live/live.spec.js` | (`npm run test:live`) the real deployed site |
| `functions/test/` | Contact form server: input checks, Cloudflare verification, rate limits |

Devices: desktop Chrome, desktop Safari, laptop, tablet, iPhone, Android, 320px phone.

## How the tests stay safe

`helpers.js` fakes the outside world: Google Analytics is blocked, Cloudflare Turnstile is a stand-in, and the contact form API is answered by the test. Tests never send real emails or analytics data. `server.js` serves the site like Firebase does, using the real headers and ignore rules from `firebase.json`.

Every test also fails if the page throws a JavaScript error or the browser blocks something because of the Content Security Policy.

## Adding tests

- **New page**: add it to `sitemap.xml`. It's then tested automatically on every device and in both languages.
- **New feature**: add a `*.spec.js` file here using `const { test, expect, open } = require("./helpers")`.
- See failures in detail: `npm run test:report`.
