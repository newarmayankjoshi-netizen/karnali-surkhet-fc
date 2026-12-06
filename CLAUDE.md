# Karnali Surkhet FC website

Official website of Karnali Surkhet FC (The Snow Leopards), Surkhet, Karnali Province, Nepal: https://karnalisurkhetfc.com

- The website is the `public/` folder (pages, scripts, images, fonts, sitemap), served by **Firebase Hosting** (project `karnali-surkhet-fc-dbd7c`). Pages are English with Nepali translations in `lang.js` (keys = the exact English text).
- Contact form: `contact.html` + `contact-form.js` → `/api/contact` → Cloud Function in `functions/` (Cloudflare Turnstile, rate limits, email via SMTP to admin@karnalisurkhetfc.com).
- Google Analytics + EU/UK cookie consent: `prefs.js` (loaded first in every page's `<head>`). Page scripts: `site.js`, `club.js`, `nav.js`.
- DNS is at Spaceship (not Cloudflare). Domain email is Google Workspace.
- **The GitHub repo is public** (github.com/newarmayankjoshi-netizen/karnali-surkhet-fc). Never commit secrets, personal data, enquiries or private notes. Commits use the neutral identity "Karnali Surkhet FC" with the GitHub no-reply address (set in this repo's git config; set it on any new computer too). Secret scanning with push protection, Dependabot alerts and a "Protect main" ruleset (no deleting, no history rewrites) are on.
- **News**: articles are Markdown files in `news-src/articles/` (format and templates: `news-src/README.md`). `npm run build:news` generates `public/news.html`, `public/news/<slug>.html` and the news entries in `public/sitemap.xml`, copying the page shell from `matches.html`. Never edit the generated files by hand. `news-src/` is not published.
- `kits.html`, `members.html`, `academy.html` exist in `public/` but are **not deployed** (see `hosting.ignore` in `firebase.json`).

## Required workflow (every change)

1. Make the change.
2. **Tests**: use the `test-engineer` agent to add/update tests for any new page or feature, then run `npm test`. See `tests/README.md`.
3. **Code review**: use the `code-reviewer` agent. It records approval with `node scripts/review-gate.js approve` only when no important problems remain. **Any change after approval needs a new review.**
4. Commit, then push and deploy. These are enforced:
   - Claude Code hook (`.claude/settings.json`) blocks `git push` / `firebase deploy` without a current review approval.
   - `.githooks/pre-push` runs `npm test` before every push; `firebase.json` `predeploy` runs `npm test` before every deploy.
5. **Before deploying**: `git fetch` and `git status` to make sure local code matches GitHub (see lesson 1). Deploy only from code that's on GitHub.
6. **After deploying**: `npm run test:live` against the real site.
7. **Record lessons**: when something new is learned (a mistake, a gotcha, a decision), add it to "Lessons learned" below in the same change.

## Rules

- Never send personal data (names, emails, messages, phone numbers) to Google Analytics or logs.
- No inline `<script>`, `onclick=` or `javascript:` links: the Content Security Policy blocks them. Put code in `.js` files.
- When a `.js` file changes, bump its `?v=` in **every** HTML page that loads it (`lang.js` is cached for a year). Then run `npm run build:news` so the news pages pick up the change too (a test fails if they're out of date). The same applies after any header, footer or `matches.html` change.
- New visible English text needs a Nepali translation in `lang.js`; removed text: remove its translation.
- New cookies, data collection or third-party services must be added to `privacy.html` (English + Nepali) and to the CSP in `firebase.json`.
- Only files in `public/` are published, so anything that must not be public stays outside it (dotfiles inside it are excluded too). Never set `hosting.public` back to the repo root.
- Use root paths (`/file.js`) in `public/404.html`: it's served for missing URLs at any depth.
- Publishing a person's photo or contact details needs their written consent (Sabin Shrestha, Sujit Basnet and Bal Gopal Shahukhala have given it).
- Privacy notice promises: enquiry emails deleted 2 years after last reply; requests answered within 30 days. Update "Last updated" dates on `privacy.html`/`terms.html` when changing them.

## Lessons learned

1. **Live site ≠ GitHub (2 Dec 2026).** Someone deployed from another computer with code that wasn't pushed (the Cloudflare Turnstile check). A deploy from the GitHub copy wiped it out and could have broken the contact form. → Always compare local code with GitHub (and, if unsure, the live site) before deploying; everyone pushes to GitHub before deploying.
2. **Windows line endings.** Some files use CRLF. Search-and-replace scripts must handle `\r\n`, or use the Edit tool.
3. **Firebase `"**/.*"` ignore also hid `/.well-known/`.** `security.txt` is served from the root and mapped to `/.well-known/security.txt` with a rewrite instead of loosening the dotfile rule.
4. **Relative script paths break on the 404 page** at deep URLs (e.g. `/news/2026/x`). Use root paths there.
5. **Ad blockers block files named `analytics.js`**, so the consent code lives in `prefs.js`, and the Cookie settings button hides itself if it's blocked.
6. **Loading Google Fonts sends visitors' IPs to Google** (ruled a GDPR breach in Germany). The Nepali font is self-hosted in `fonts/`.
7. **Google Analytics "Recent events" takes up to 24-48 hours** to list a new event; Realtime shows it in minutes. Key events are marked with the star in Admin → Events.
8. **Firebase CLI isn't installed globally**; use `npx --yes firebase-tools@latest ...`. Python isn't installed; use Node for scripts.
9. **`$RESOURCE_DIR` doesn't expand on Windows** in Firebase predeploy commands; use plain commands run from the project folder.
10. **Test timing:** after a failed Cloudflare check the check re-runs and clears its message. Tests record every message shown instead of checking at one moment.
11. **New agents and hooks in `.claude/` only load after restarting Claude Code** (or reopening the VS Code panel).
12. **The review gate errs on the safe side:** a command containing the words "git push" or "firebase deploy" mid-way through quoted text (e.g. a commit message) is blocked even when it isn't a real push/deploy. Reword the text, or put scripts in a file. A test in `tests/review-gate.test.js` records this.
13. **Full test runs can be flaky under load (3 Dec 2026):** 10 tests timed out during the pre-push run but passed when re-run alone. The suite now uses half the CPU, 10s per check and one retry; tests that pass only on retry show as "flaky" in the report: look into those rather than ignoring them.
14. **Firebase's `"**/.*"` hides dot-files but NOT files inside dot-folders (3 Dec 2026).** `.claude/` and `.githooks/` were published until `"**/.*/**"` was added. The local test server had hidden them anyway, so only the live check caught it. → `tests/server.js` now applies only the real `firebase.json` rules, and `npm run test:live` after every deploy is essential.
15. **`privacy.html` and `terms.html` have their own footer CSS (4 Dec 2026).** Their `.footlinks` is a flex column (1.4fr grid, 50px gap), while the other pages use a grid (1.3fr, 35px gap). A grid-only rule like `justify-self` did nothing there until `align-self` was added. → When changing footer CSS, change and check those two pages separately.
16. **Social media links are plain links only (4 Dec 2026).** Facebook/Instagram are linked, never embedded: no Meta scripts, pixels or widgets, so no Meta cookies and no CSP change. `tests/security.spec.js` fails if anything is ever loaded from them. Adding embeds would need privacy notice, consent and CSP changes.
17. **The pre-push test hook was silently skipped on Mac (4 Dec 2026).** `.githooks/pre-push` had been committed without the "executable" flag (Windows doesn't record it), so git printed a hint and pushed without running tests. Fixed with `git update-index --chmod=+x .githooks/pre-push`. → If a push finishes instantly with an "ignored hook" hint, the tests did not run.
18. **`lang.js` is cached for a year even in local previews (4 Dec 2026).** `tests/server.js` sends the same `immutable` header as Firebase, so after changing a translation a browser kept showing the old text, even on refresh. → Bump `lang.js?v=` on every page after each translation change, also during previews.
19. **Nepali dates use Bikram Sambat (4 Dec 2026).** In Nepali mode, dates are shown in BS (e.g. 13 February 2027 = २०८३ फागुन १ गते). Check each conversion against Hamro Patro (hamropatro.com); don't calculate it.
20. **Share buttons must not count as contacts (4 Dec 2026).** `prefs.js` counts every `wa.me` link click as a WhatsApp contact, so news share buttons (`a.share-link`) send a separate GA `share` event instead. Any new share or WhatsApp link that isn't a real contact needs the same treatment.
21. **Images exported from Canva carry hidden details (5 Dec 2026).** The coach's poster PNG held XMP metadata with the designer's name, the club's Canva account and document IDs and an "AI-generated" tag, and the share JPG made from it kept them. The code review caught it before publishing. → Strip metadata from every new image (`magick in -strip out`; `cwebp` drops it by default). A test fails if any published image contains XMP or Canva details.
22. **Form server changes need a functions deploy (6 Dec 2026).** The partner form (`/api/partner`) runs in the same Cloud Function as the contact form. Hosting alone would send it to the old function code and every enquiry would fail. → Deploy with `--only functions,hosting` whenever `functions/` changes, from code that's on GitHub (see lesson 1), then send one real test enquiry; the automated tests never send real email. Sponsor confirmation emails are capped at 50 a day (`ACK_DAILY_LIMIT`) to protect the club mailbox.
23. **A functions deploy can stop before releasing the website (6 Dec 2026).** `deploy --only functions,hosting` updated the function and uploaded the files, then failed on a missing Artifact Registry cleanup policy, so hosting was never released (the partner page stayed 404). A 1-day cleanup policy is now set for us-central1 (`functions:artifacts:setpolicy`). → After any deploy, check the output says "release complete" and run `npm run test:live`; if hosting wasn't released, deploy hosting again from the same GitHub code.
24. **Safari reports a harmless Turnstile frame message (6 Dec 2026).** On the contact and partner pages, WebKit raises a page error ("…challenges.cloudflare.com" from accessing a frame with origin "https://karnalisurkhetfc.com"…) from inside Cloudflare's widget, with the start of the message cut off. It appeared in the live tests once partners.html followed contact.html in the sitemap. `tests/live/live.spec.js` ignores only that exact message, for karnalisurkhetfc.com only (running it against a preview URL will fail safe).
25. **Measure request headers on the live site; don't guess them (6 Dec 2026).** The per-visitor form limit depends on which X-Forwarded-For entry is the visitor. Through Firebase Hosting it is always `<visitor>, <Google proxy>`, and Hosting drops any X-Forwarded-For the visitor sends. A direct Cloud Run call gets `<whatever the caller sent>, <caller>`. The limiter keys on the second-to-last entry, or on the only entry. A probe that compared IPv4 with IPv6 from one machine was misleading: this network reaches the site from the same IPv4 address either way, so both looked like one visitor. That led to two unnecessary deploys: a temporary limit of 20 and a header-echo endpoint, both since removed. → Look at real headers (a temporary echo of the caller's own headers, never logged) before changing code that depends on them, and test "another visitor" from a genuinely different network (e.g. a phone on mobile data).
26. **The website is published from `public/` (6 Dec 2026).** Firebase used to publish the whole repo minus an `ignore` list, so every new private file (`firestore.rules`, new `functions/` files, notes) had to be remembered in that list, and lesson 14 showed how easily one slips through. Now only `public/` is published, `tests/server.js` serves the same folder, and file paths in scripts and tests point there. → New pages, scripts and images go in `public/`; everything else stays outside it.
27. **Commit records exposed personal details (7 Dec 2026).** Before the repo went public, its history showed a work email, a personal Gmail and a Mac's name as commit authors, because git had no identity set and used the computer's defaults. The history was rewritten to the neutral identity and pushed to a fresh repo (rewriting the old one would have left old commits reachable on GitHub); the old repo is kept private as `karnali-surkhet-fc-private-archive`, and a full backup bundle is on the Mac. → Any other computer must clone the repo again (old copies have the old history: don't push from them), and set `git config user.name` / `user.email` to the neutral identity first.
