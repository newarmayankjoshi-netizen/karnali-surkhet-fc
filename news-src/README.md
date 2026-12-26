# News articles

Each file in `articles/` is one news article. The build turns them into `public/news.html` (the list) and `public/news/<slug>.html` (one page per article), and adds them to `public/sitemap.xml`. This folder is not published.

## Adding an article

1. Copy a template from `templates/` (player signing, coach appointment, sponsor announcement) into `articles/`, named `YYYY-MM-DD-short-name.md`.
2. Fill in every `{{...}}`. The build refuses to run while any are left.
3. Run `npm run build:news`, then preview with `node tests/server.js` and open http://localhost:4173/news.html.
4. Follow the usual workflow in CLAUDE.md (tests, review, commit, push, deploy).

The newest eligible article is featured by default. Set `featured: true` to promote an approved lead story.

## Article details (between the `---` lines)

| Field | Required | Notes |
|---|---|---|
| `title`, `title_ne` | yes | English and Nepali headline |
| `slug` | yes | Web address: `news/<slug>.html`. Lowercase letters, numbers and hyphens. Don't change it after publishing, or shared links break. |
| `date` | yes | `YYYY-MM-DD` |
| `date_ne` | yes | Bikram Sambat date in Nepali, e.g. `२०८३ मंसिर १७`. Look it up on hamropatro.com; don't calculate it. |
| `category` | yes | `club`, `players`, `coaching`, `partners` or `matches` |
| `summary`, `summary_ne` | yes | One sentence. Used on the list, in Google results and in Facebook/WhatsApp previews. |
| `image`, `image_alt`, `image_alt_ne` | no | A photo under `/img/news/` (the folder `public/img/news/`) (webp, png or jpg) and its description in both languages. |
| `share_image` | no | Picture for Facebook/WhatsApp previews (1200×630 PNG or JPG). Defaults to the club crest. |

## Article text

English first, then a line `<!-- ne -->`, then the Nepali text. Supported formatting: blank line between paragraphs, `## Heading`, `- list item`, `**bold**`, `*italic*`, block quotes with `> `, and two spaces at the end of a line for a line break. HTML is not allowed.

## Rules

- A person's photo or contact details need their written consent (see CLAUDE.md).
- Every article needs the Nepali version; ask a fluent speaker to check it.

## Editorial and SEO options

| Field | Notes |
|---|---|
| `id` | Stable, unique editorial identifier for integrations. Defaults to the slug. |
| `layout` | `squad` for a squad announcement: position counters, animated player cards and tap-to-enlarge. Each `##` heading must be followed by its card images. |
| `featured` | `true` gives a story lead priority. When several are marked, the newest wins. `false` excludes a story from the automatic lead. |
| `tags` | Comma-separated search terms. Include English and Nepali equivalents as needed. |
| `image_caption`, `image_caption_ne` | Verified photo caption in both languages. |
| `image_credit`, `image_credit_ne` | Approved credit. Proper names can share the same spelling. |
| `local_video` | MP4 under `/video/` with `image` as the poster. Use either this or `featured_video`. |
| `featured_video` | The ID of an approved entry in `media.json`. The article displays a click-to-play video in the hero position. |
| `author`, `author_ne` | Optional approved byline and its Nepali form. Without a byline, structured data credits the club. |
| `seo_title`, `seo_title_ne` | Optional search titles. The headline is the default. |
| `seo_description`, `seo_description_ne` | Optional search descriptions. The summary is the default. |
| `related` | Comma-separated article slugs in display order. By default, the site recommends up to three articles, prioritising the same category. |

For a table, separate columns with pipes, start and end each row with a pipe, and put a row of at least three hyphens per column beneath the header. The first column labels each row.

Start each line of a quotation with `> ` to display it as a block quote. Use only verified quotations. Reading time is calculated separately for each language. Search uses the headline, summary, category, date and tags.

## Publishing approved media

Edit `media.json` and rebuild. The JSON and Markdown live outside the hosting directory. A future KFIS integration can supply the same fields and use `id` to track articles across updates. Existing slugs and publication dates must stay fixed after publication.

- **Breaking news.** Set `breaking` to `{"enabled":true,"article":"existing-article-slug"}`. Set it to `null` or set `enabled` to `false` to hide the banner.
- **SKFC TV.** Add an entry to `videos` with `id`, either an approved MP4 path under `/video/` in `src` or the official YouTube video ID in `youtube`, `title`, `title_ne`, `category`, a local `thumbnail` under `/img/`, and `format` set to `portrait` or `landscape`. Set `featured` to `true` to promote it. Add `duration` as `m:ss` or `h:mm:ss` if verified. Categories are `signings`, `interviews`, `club`, `backstage`, `training`, `highlights` and `supporters`. YouTube is contacted only after the visitor chooses to play. Verify that each approved video permits embedding before release.
- **Galleries.** Add a gallery with `title`, `title_ne`, `category`, and `photos`. Each photo can reference an existing article with `{"article":"article-slug"}`, or specify `src`, `alt`, `alt_ne`, `caption`, `caption_ne`, and approved `credit` and `credit_ne` where available. An optional gallery `video` object takes `src` (an MP4 under `/video/`), `caption` and `caption_ne`. The first photo is the poster. Categories are `players`, `training`, `events`, `matchday`, `supporters` and `community`.
- **Press centre.** The section and navigation link are paused. Set `pressEnabled` to `true` when the section is ready. Add approved files under `public/media/`, then add a `press` entry with `title`, `title_ne`, `file` and `type` (`release`, `brand` or `kit`). The crest download points to the existing official file at `/crest.webp`. Record rights and attribution before publishing any new materials. The accreditation section can be connected to a future approved application workflow.
- **Preview.** Run `npm run build:news` and `npm test`. Review both languages, credits, social images, keyboard access, and local links before publishing. Follow the project’s review requirements and request approval before creating a Firebase preview channel.

Approved reusable art can also go under `public/img/news/`. In `media.json`, use the optional `covers` mapping with `src`, `alt` and `alt_ne` per entry. The `masthead` key supplies the landing background. Article category keys such as `players` and `coaching` supply card art when the article has no image. A key such as `tv-signings` supplies SKFC TV category art and serves as the thumbnail fallback for a matching video.
