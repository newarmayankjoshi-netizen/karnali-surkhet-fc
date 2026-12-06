# News articles

Each file in `articles/` is one news article. The build turns them into `public/news.html` (the list) and `public/news/<slug>.html` (one page per article), and adds them to `public/sitemap.xml`. This folder is not published.

## Adding an article

1. Copy a template from `templates/` (player signing, coach appointment, sponsor announcement) into `articles/`, named `YYYY-MM-DD-short-name.md`.
2. Fill in every `{{...}}`. The build refuses to run while any are left.
3. Run `npm run build:news`, then preview with `node tests/server.js` and open http://localhost:4173/news.html.
4. Follow the usual workflow in CLAUDE.md (tests, review, commit, push, deploy).

The newest article (by `date`) is featured at the top automatically.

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

English first, then a line `<!-- ne -->`, then the Nepali text. Supported formatting: blank line between paragraphs, `## Heading`, `- list item`, `**bold**`, `*italic*`, and two spaces at the end of a line for a line break. HTML is not allowed.

## Rules

- A person's photo or contact details need their written consent (see CLAUDE.md).
- Every article needs the Nepali version; ask a fluent speaker to check it.
