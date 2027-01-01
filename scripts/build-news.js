#!/usr/bin/env node
/* build-news.js: turns the articles in news-src/articles/*.md into static pages.
 *
 *   node scripts/build-news.js          write public/news.html, news/<slug>.html and the news part of sitemap.xml
 *   node scripts/build-news.js --check  only check that those files are up to date (used by the tests)
 *
 * The page shell (head, styles, header, footer, scripts) is copied from matches.html,
 * so news pages always match the rest of the site. Re-run this after changing matches.html,
 * the header/footer, or any ?v= version. See news-src/README.md for the article format.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { mediaTemplates } = require("./news-media");

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "news-src", "articles");
const PUBLIC = path.join(ROOT, "public"); // the published website (firebase.json "public")
const SITE = "https://karnalisurkhetfc.com";
const SHARE_IMAGE = "/img/news/share-default.jpg";
const NEWS_JS = "news.js?v=20261214-ksfc-tv";
const ARTICLE_JS = "news-article.js?v=20261227-viewer";
const NEWS_CSS = "news.css?v=20261227-half3";

const CATEGORIES = {
  club: "Club announcements",
  players: "Players",
  coaching: "Coaching staff",
  partners: "Partners",
  matches: "Matches",
};
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fail = (msg) => { throw new Error(msg); };

function asset(rel, directory, extension, source = "Media") {
  if (typeof rel !== "string" || !rel.startsWith(directory) || !/^\/[\w./-]+$/.test(rel) ||
    rel.split("/").some((part, i) => i > 0 && (!part || part === "." || part === "..")) ||
    !extension.test(rel) || !fs.existsSync(path.join(PUBLIC, rel)) ||
    !fs.statSync(path.join(PUBLIC, rel)).isFile()) fail(`${source}: Invalid or missing public asset: ${rel}`);
}

// ---- Reading articles -------------------------------------------------------

function parseArticle(file) {
  const text = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const name = path.basename(file);
  const m = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) fail(`${name}: must start with a --- block of details`);
  const meta = {};
  for (const line of m[1].split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const kv = line.match(/^([a-z_]+):\s*(.*)$/);
    if (!kv) fail(`${name}: can't read the line "${line}"`);
    meta[kv[1]] = kv[2].trim();
  }
  const parts = m[2].split(/^<!--\s*ne\s*-->\s*$/m);
  if (parts.length !== 2) fail(`${name}: needs exactly one <!-- ne --> line between the English and Nepali text`);
  if ([m[2], ...Object.values(meta)].some((s) => s.includes("{{"))) fail(`${name}: still has a {{PLACEHOLDER}} from the template`);
  for (const key of ["title", "title_ne", "slug", "date", "date_ne", "category", "summary", "summary_ne"]) {
    if (!meta[key]) fail(`${name}: missing "${key}"`);
  }
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(meta.slug)) fail(`${name}: slug may only use a-z, 0-9 and single hyphens`);
  const utc = new Date(meta.date + "T00:00:00Z");
  if (Number.isNaN(+utc) || utc.toISOString().slice(0, 10) !== meta.date) fail(`${name}: date must be YYYY-MM-DD`);
  if (!Object.hasOwn(CATEGORIES, meta.category)) fail(`${name}: category must be one of ${Object.keys(CATEGORIES).join(", ")}`);
  if (meta.image) {
    asset(meta.image, "/img/", /\.(webp|png|jpe?g)$/, name);
    if (!meta.image_alt || !meta.image_alt_ne) fail(`${name}: an image needs image_alt and image_alt_ne`);
  }
  if (meta.local_video) {
    asset(meta.local_video, "/video/", /\.mp4$/, name);
    if (!meta.image || meta.featured_video) fail(`${name}: local_video requires a poster image and cannot accompany featured_video`);
  }
  if (meta.share_image) asset(meta.share_image, "/img/", /\.(png|jpe?g)$/, name);
  if (meta.featured && !["true", "false"].includes(meta.featured)) fail(`${name}: featured must be true or false`);
  if (parts.some((part) => !part.trim())) fail(`${name}: both article bodies are required`);
  // Welcome announcements have H1 "Welcome" and an H2 name line, so their sections are H3.
  const level = meta.display_heading ? 3 : 2;
  const minutes = (body) => Math.max(1, Math.ceil(body.trim().split(/\s+/).length / 200));
  return { ...meta, id: meta.id || meta.slug, tags: (meta.tags || "").split(",").map((tag) => tag.trim()).filter(Boolean),
    related: (meta.related || "").split(",").map((slug) => slug.trim()).filter(Boolean),
    file: name, en: markdown(parts[0], name, level), ne: markdown(parts[1], name, level), minutes: parts.map(minutes) };
}

function readArticles() {
  const articles = fs.readdirSync(SRC).filter((f) => f.endsWith(".md")).map((f) => parseArticle(path.join(SRC, f)));
  const seen = new Set();
  const ids = new Set();
  for (const a of articles) {
    if (seen.has(a.slug)) fail(`Two articles use the slug "${a.slug}"`);
    seen.add(a.slug);
    if (ids.has(a.id)) fail(`Two articles use the identifier "${a.id}"`);
    ids.add(a.id);
  }
  for (const a of articles) {
    if (a.related.includes(a.slug) || a.related.some((slug) => !seen.has(slug))) fail(`${a.file}: related must reference other article slugs`);
  }
  // Newest first; same day: alphabetical by title so the order never changes at random.
  return articles.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

// A small Markdown subset: paragraphs, ## headings, - lists, **bold**, *italic*,
// pipe tables, image blocks, and two trailing spaces for a line break. Raw HTML is not allowed.
function markdown(src, name, level = 2) {
  if (/<[a-z/!]/i.test(src)) fail(`${name}: HTML tags are not allowed in the article text`);
  const inline = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>");
  const out = [];
  for (const block of src.trim().split(/\n\s*\n/)) {
    const lines = block.split("\n");
    if (lines.every((line) => line.startsWith("!["))) {
      const images = lines.map((line) => {
        const match = line.match(/^!\[([^\]]+)\]\(([^)]+)\)$/);
        if (!match || !match[1].trim()) fail(`${name}: article images need alt text and a local path`);
        const [, alt, src] = match;
        asset(src, "/img/", /\.(webp|png|jpe?g)$/, name);
        return `<img src="${src}" alt="${esc(alt)}" ${sizeAttrs(src)} loading="lazy" decoding="async">`;
      });
      out.push(`<div class="news-posters">${images.join("")}</div>`);
    }
    else if (/^##\s/.test(block)) out.push(`<h${level}>${inline(block.replace(/^##\s+/, "").trim())}</h${level}>`);
    else if (lines.length >= 3 && lines.every((line) => /^\|.+\|$/.test(line)) && /^\|(?:\s*-{3,}\s*\|)+$/.test(lines[1])) {
      const [headers, separator, ...rows] = lines.map((line) => line.slice(1, -1).split("|").map((cell) => cell.trim()));
      if ([separator, ...rows].some((row) => row.length !== headers.length)) fail(`${name}: table rows must have the same number of columns`);
      const heading = headers.map((cell) => `<th scope="col">${inline(cell)}</th>`).join("");
      const body = rows.map(([label, ...cells]) =>
        `<tr><th scope="row">${inline(label)}</th>${cells.map((cell) => `<td>${inline(cell)}</td>`).join("")}</tr>`).join("\n");
      out.push(`<table class="news-table"><thead><tr>${heading}</tr></thead><tbody>\n${body}\n</tbody></table>`);
    }
    else if (lines.every((l) => /^>\s/.test(l))) out.push(`<blockquote><p>${lines.map((l) => inline(l.replace(/^>\s+/, ""))).join(" ")}</p></blockquote>`);
    else if (lines.every((l) => /^-\s/.test(l))) out.push(`<ul>${lines.map((l) => `<li>${inline(l.replace(/^-\s+/, "").trim())}</li>`).join("")}</ul>`);
    else out.push(`<p>${lines.map((l, i) => inline(l.trim()) + (i < lines.length - 1 ? (/ {2}$/.test(l) ? "<br>" : " ") : "")).join("")}</p>`);
  }
  return out.join("\n");
}

// Width and height of a PNG, JPEG or WebP file, read from its header, so pages can reserve the right space.
function imageSize(rel) {
  const b = fs.readFileSync(path.join(PUBLIC, rel));
  try { return readSize(b); } catch (e) { /* a cut-off file: fall through to the clear error below */ }
  fail(`${rel}: can't read the image size (use PNG, JPEG or WebP)`);
}
function readSize(b) {
  if (b.toString("ascii", 1, 4) === "PNG") return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
    const kind = b.toString("ascii", 12, 16);
    if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (kind === "VP8L") { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
    if (kind === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  throw new Error("unknown format");
}
const sizeAttrs = (rel) => { const [w, h] = imageSize(rel); return `width="${w}" height="${h}"`; };

const enDate = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
const both = (tag, en, ne, cls = "") => {
  const c = cls ? ` class="${cls}"` : "";
  return `<${tag}${c} data-lang-only="en">${en}</${tag}><${tag}${c} data-lang-only="ne" lang="ne" hidden>${ne}</${tag}>`;
};
const t = (en, ne) => both("span", esc(en), esc(ne));
const dateHtml = (a) => `<time datetime="${a.date}">${both("span", enDate(a.date), esc(a.date_ne))}</time>`;

// ---- Page shell from matches.html -----------------------------------------------

function shell() {
  const src = fs.readFileSync(path.join(PUBLIC, "matches.html"), "utf8").replace(/\r\n/g, "\n");
  const take = (re, what) => { const m = src.match(re); if (!m) fail(`matches.html: can't find ${what}`); return m; };
  const head = take(/^([\s\S]*?)<title>[\s\S]*?(<link rel="icon"[^>]*>)\n?([\s\S]*?<\/style>)/, "the head");
  const body = take(/<\/head><body[^>]*>([\s\S]*?)<main id="top">[\s\S]*?<\/main>([\s\S]*?)(<script[\s\S]*)<\/body><\/html>\s*$/, "the body");
  const scripts = body[3].split("\n").filter((l) => l.trim() && !/countdown\.js|matches-calendar\.js/.test(l)).join("\n");
  const header = body[1].replace(/ aria-current="page"/g, "").replace('<a href="news.html">', '<a href="news.html" aria-current="page">');
  if (!header.includes('aria-current="page"')) fail("matches.html: the header has no News link");
  return { start: head[1], icon: head[2], style: head[3], header, footer: body[2], scripts };
}

// Article pages live in /news/, so every relative link must become a root path.
const rootPaths = (html) => html
  .replace(/(\s(?:href|src)=")(?!https?:|\/|#|mailto:|data:)/g, "$1/")
  .replace(/url\((['"]?)(?!https?:|\/|data:|#)/g, "url($1/");

function page({ sh, title, titleNe, description, descriptionNe, url, type, image, imageAlt, extraHead = "", main, scripts, root }) {
  const meta = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    `<meta name="ksfc-title-ne" content="${esc(titleNe)}"><meta name="ksfc-description-ne" content="${esc(descriptionNe)}">`,
    `<meta property="og:type" content="${type}"><meta property="og:site_name" content="Surkhet Karnali FC"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:locale" content="en_GB"><meta property="og:locale:alternate" content="ne_NP">`,
    `<meta property="og:image" content="${SITE}${image}"><meta property="og:image:alt" content="${esc(imageAlt)}"><meta name="twitter:card" content="summary_large_image">`,
    `  <link rel="canonical" href="${url}">`,
    `  <meta property="og:url" content="${url}">`,
    extraHead,
    `<link rel="stylesheet" href="${NEWS_CSS}">`,
    sh.icon,
  ].filter(Boolean).join("\n");
  let html = `${sh.start}${meta}\n${sh.style}\n<link rel="stylesheet" href="/page-background.css?v=20261222-interior">\n</head><body class="page-news">\n${sh.header}<main id="top">\n${main}\n</main>${sh.footer}${scripts}\n</body></html>\n`;
  if (root) html = rootPaths(html);
  return html;
}

// ---- News index -------------------------------------------------------------------

function card(a, i, media) {
  const img = a.image || "/crest.webp";
  const loading = i === 0 ? "eager" : "lazy";
  const thumbnail = (!a.image && media.coverImage(a.category, loading)) ||
    `<img src="${img.slice(1)}" alt="" ${sizeAttrs(img)} loading="${loading}"${i === 0 ? ' fetchpriority="high"' : ""} decoding="async">`;
  return `<article class="news-card${i === 0 ? " news-featured" : i < 3 ? " news-secondary" : ""}" data-category="${a.category}">` +
    `<span class="news-tags" hidden>${esc(a.tags.join(" "))}</span><a class="news-card-link" href="news/${a.slug}.html">` +
    `<div class="news-card-media">${thumbnail}</div>` +
    `<div class="news-card-body"><div class="label news-meta"><span>${CATEGORIES[a.category]}</span> · ${dateHtml(a)}</div>` +
    both("h3", esc(a.title), esc(a.title_ne)) +
    both("p", esc(a.summary), esc(a.summary_ne), "news-summary") +
    `<span class="news-more">Read article</span></div></a></article>`;
}

function indexPage(sh, articles, media) {
  const used = Object.keys(CATEGORIES).filter((c) => articles.some((a) => a.category === c));
  const filters = `<div class="news-filters" hidden><span class="news-filter-label">Filter by category</span>` +
    `<button type="button" class="news-filter" data-filter="all" aria-pressed="true">All</button>` +
    used.map((c) => `<button type="button" class="news-filter" data-filter="${c}" aria-pressed="false">${CATEGORIES[c]}</button>`).join("") + `</div>`;
  const featured = articles.find((a) => a.featured === "true") || articles.find((a) => a.featured !== "false");
  const ordered = featured ? [featured, ...articles.filter((a) => a !== featured)] : articles;
  const cards = ordered.map((a, i) => card(a, featured ? i : i + 3, media));
  const cover = media.coverImage("masthead", "eager");
  const main = `<section class="news-index"><header class="news-masthead">${cover ? `<div class="news-masthead-cover">${cover}</div>` : ""}<div class="wrap">
    <h1>${t("News & Media Centre", "समाचार तथा मिडिया केन्द्र")}</h1>
    <nav class="media-nav" aria-label="News and media">
      <a href="#latest">${t("Latest news", "ताजा समाचार")}</a>
      <a href="#ksfc-tv">${t("SKFC TV", "एसकेएफसी टीभी")}</a>
      <a href="#galleries">${t("Galleries", "तस्बिर सङ्ग्रह")}</a>${media.pressEnabled ? `
      <a href="#press">${t("Press centre", "प्रेस केन्द्र")}</a>` : ""}
    </nav></div></header><div class="wrap news-content">
    ${media.breaking()}<section id="latest" class="latest-news">
    ${both("h2", "Latest news", "ताजा समाचार")}
    <div class="news-tools" hidden><label class="news-search">${t("Search news", "समाचार खोज्नुहोस्")}
      <input type="search" autocomplete="off" maxlength="120"></label>${filters}</div>
    <div class="news-list${featured ? " news-editorial" : ""}">${cards.join("\n")}</div><p class="news-empty" role="status"${articles.length ? " hidden" : ""}>No articles in this category yet.</p>
    <div class="news-search-empty" role="status" hidden>${t("No articles match your search.", "तपाईंको खोजसँग मिल्ने कुनै लेख भेटिएन।")}</div>
    <p class="news-pagination" hidden><button type="button" class="news-load">${t("Load more", "थप समाचार हेर्नुहोस्")}</button></p>
    </section>${media.index()}</div></section>`;
  const scripts = sh.scripts.replace(/(<script src="lang\.js)/, `<script src="${NEWS_JS}"></script>\n$1`);
  return page({
    sh, main, scripts, root: false, type: "website",
    title: "News | Surkhet Karnali FC", titleNe: "समाचार | सुर्खेत कर्णाली एफसी",
    description: "Latest news, announcements and signings from Surkhet Karnali FC, The Snow Leopards.",
    descriptionNe: "स्नो लेपर्ड्स, सुर्खेत कर्णाली एफसीका ताजा समाचार, घोषणा र खेलाडी अनुबन्ध।",
    url: `${SITE}/news.html`, image: SHARE_IMAGE, imageAlt: "Surkhet Karnali FC snow leopard crest",
  });
}

// ---- Article pages -------------------------------------------------------------------

function articlePage(sh, a, articles, media) {
  const url = `${SITE}/news/${a.slug}.html`;
  const shareImage = a.share_image || SHARE_IMAGE;
  const fb = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(`${a.title} ${url}`)}`;
  const newTab = '<span class="sr-only"> (opens in a new tab)</span>';
  const caption = a.image_caption ? t(a.image_caption, a.image_caption_ne || a.image_caption) : "";
  const credit = a.image_credit ? `<small>${t(a.image_credit, a.image_credit_ne || a.image_credit)}</small>` : "";
  const x = `https://x.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(a.title)}`;
  const figure = a.local_video
    ? `<figure class="news-figure"><video controls playsinline preload="none" poster="${a.image}" src="${a.local_video}" aria-labelledby="video-title"></video><figcaption id="video-title">${t(a.title, a.title_ne)}</figcaption></figure>`
    : a.image
    ? `<figure class="news-figure"><img src="${a.image}" alt="${esc(a.image_alt)}" data-alt-ne="${esc(a.image_alt_ne)}" ${sizeAttrs(a.image)} loading="eager" fetchpriority="high" decoding="async">${caption || credit ? `<figcaption>${caption}${credit}</figcaption>` : ""}</figure>`
    : "";
  const ld = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: a.title,
    description: a.seo_description || a.summary,
    datePublished: a.date,
    image: [`${SITE}${shareImage}`],
    mainEntityOfPage: url,
    inLanguage: ["en", "ne"],
    author: a.author ? { "@type": "Person", name: a.author } : { "@type": "Organization", name: "Surkhet Karnali FC", url: `${SITE}/` },
    publisher: { "@type": "Organization", name: "Surkhet Karnali FC", logo: { "@type": "ImageObject", url: `${SITE}/crest.webp` } },
  };
  const index = articles.indexOf(a);
  const related = a.related.length ? [...new Set(a.related)].map((slug) => articles.find((item) => item.slug === slug))
    : articles.filter((item) => item !== a).sort((left, right) => Number(right.category === a.category) - Number(left.category === a.category)).slice(0, 3);
  const storyLink = (item) => `<a href="/news/${item.slug}.html">${t(item.title, item.title_ne)}</a>`;
  const neighbour = (item, en, ne, rel) => item ? `<div><span>${t(en, ne)}</span>${storyLink(item).replace("<a ", `<a rel="${rel}" `)}</div>` : "";
  const minutesNe = new Intl.NumberFormat("ne-NP", { numberingSystem: "deva" }).format(a.minutes[1]);
  const main = `<article class="section news-article${a.layout === "squad" ? " news-squad" : ""}"><div class="wrap news-wrap">` +
    `<p class="news-back"><a href="news.html">← All news</a></p>` +
    `<div class="label news-meta"><span>${CATEGORIES[a.category]}</span> · ${dateHtml(a)}</div>` +
    (a.display_heading
      ? both("h1", esc(a.display_heading), esc(a.display_heading_ne || a.display_heading), "news-title news-welcome") +
        both("h2", esc(a.display_subheading || a.title), esc(a.display_subheading_ne || a.title_ne), "news-title news-announcement-title")
      : both("h1", esc(a.title), esc(a.title_ne), "news-title")) +
    both("p", esc(a.summary), esc(a.summary_ne), "news-lede") +
    `<p class="news-reading">${t(`${a.minutes[0]} min read`, `पढ्न ${minutesNe} मिनेट`)}${a.author ? ` · ${t(a.author, a.author_ne || a.author)}` : ""}</p>` +
    (a.featured_video ? media.articleVideo(a.featured_video) : figure) +
    `<div class="news-body" data-lang-only="en">\n${a.en}\n</div>` +
    `<div class="news-body" data-lang-only="ne" lang="ne" hidden>\n${a.ne}\n</div>` +
    `<div class="news-share"><span class="news-share-label">Share this article</span>` +
    `<a class="share-link" data-share="facebook" href="${esc(fb)}" target="_blank" rel="noopener noreferrer">Facebook${newTab}</a>` +
    `<a class="share-link" data-share="whatsapp" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">WhatsApp${newTab}</a>
` +
    `<a class="share-link" data-share="x" href="${esc(x)}" target="_blank" rel="noopener noreferrer">X${newTab}</a>
    <button class="share-link" type="button" data-copy-link hidden>${t("Copy link", "लिङ्क प्रतिलिपि गर्नुहोस्")}</button></div>
    <p class="news-copy-status" role="status" hidden></p>` +
    `<nav class="news-neighbours" aria-label="Article navigation">${neighbour(articles[index - 1], "Newer article", "नयाँ लेख", "prev")}
    ${neighbour(articles[index + 1], "Older article", "पुरानो लेख", "next")}</nav>` +
    (related.length ? `<section class="news-related">${both("h2", "Related articles", "सम्बन्धित लेखहरू")}<ul>${related.map((item) => `<li>${storyLink(item)}</li>`).join("")}</ul></section>` : "") +
    `</div></article>`;
  return page({
    sh, main, scripts: sh.scripts + `\n<script src="${ARTICLE_JS}"></script>` +
      (a.featured_video ? `\n<script src="${NEWS_JS}"></script>` : ""), root: true, type: "article",
    title: `${a.seo_title || a.title} | Surkhet Karnali FC`, titleNe: `${a.seo_title_ne || a.title_ne} | सुर्खेत कर्णाली एफसी`,
    description: a.seo_description || a.summary, descriptionNe: a.seo_description_ne || a.summary_ne, url,
    image: shareImage, imageAlt: a.share_image ? a.title : "Surkhet Karnali FC snow leopard crest",
    extraHead: `<meta property="article:published_time" content="${a.date}"><meta property="article:section" content="${CATEGORIES[a.category]}">\n` +
      `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`,
  });
}

// ---- Sitemap -------------------------------------------------------------------

function sitemap(articles) {
  const file = path.join(PUBLIC, "sitemap.xml");
  const lines = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n").split("\n").filter((l) => !l.includes(`${SITE}/news`));
  const newest = articles[0] ? articles[0].date : "2026-12-04";
  const add = [`  <url><loc>${SITE}/news.html</loc><lastmod>${newest}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>`,
    ...articles.map((a) => `  <url><loc>${SITE}/news/${a.slug}.html</loc><lastmod>${a.date}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url>`)];
  const end = lines.findIndex((l) => l.includes("</urlset>"));
  if (end < 0) fail("sitemap.xml: no </urlset>");
  lines.splice(end, 0, ...add);
  return lines.join("\n");
}

// ---- Main -------------------------------------------------------------------

function build(data = JSON.parse(fs.readFileSync(path.join(SRC, "..", "media.json"), "utf8"))) {
  const articles = readArticles();
  const sh = shell();
  const files = new Map();
  const media = mediaTemplates({ both, esc, sizeAttrs, asset, fail }, data, articles);
  files.set("news.html", indexPage(sh, articles, media));
  for (const a of articles) files.set(`news/${a.slug}.html`, articlePage(sh, a, articles, media));
  files.set("sitemap.xml", sitemap(articles));
  return files;
}

function main() {
  const check = process.argv.includes("--check");
  let files;
  try { files = build(); } catch (e) { console.error("News build failed: " + e.message); process.exit(1); }
  const newsDir = path.join(PUBLIC, "news");
  const stale = fs.existsSync(newsDir) ? fs.readdirSync(newsDir).filter((f) => f.endsWith(".html") && !files.has(`news/${f}`)) : [];
  if (check) {
    const outdated = [...files].filter(([f, html]) => !fs.existsSync(path.join(PUBLIC, f)) || fs.readFileSync(path.join(PUBLIC, f), "utf8").replace(/\r\n/g, "\n") !== html).map(([f]) => f);
    const problems = [...outdated, ...stale.map((f) => `news/${f} (no article for it)`)];
    if (problems.length) { console.error("News pages are out of date. Run: npm run build:news\n  " + problems.join("\n  ")); process.exit(1); }
    console.log(`News pages are up to date (${files.size - 2} articles).`);
    return;
  }
  fs.mkdirSync(newsDir, { recursive: true });
  for (const f of stale) fs.unlinkSync(path.join(newsDir, f));
  for (const [f, html] of files) fs.writeFileSync(path.join(PUBLIC, f), html);
  console.log(`Built news.html and ${files.size - 2} article page(s); updated sitemap.xml.` + (stale.length ? ` Removed: ${stale.join(", ")}` : ""));
}

if (require.main === module) main();
module.exports = { build, markdown, parseArticle, imageSize };
