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

const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "news-src", "articles");
const PUBLIC = path.join(ROOT, "public"); // the published website (firebase.json "public")
const SITE = "https://karnalisurkhetfc.com";
const SHARE_IMAGE = "/img/news/share-default.jpg";
const NEWS_JS = "news.js?v=20261204-news";
const NEWS_CSS = "news.css?v=20261205-cards";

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
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date) || Number.isNaN(Date.parse(meta.date + "T00:00:00Z"))) fail(`${name}: date must be YYYY-MM-DD`);
  if (!CATEGORIES[meta.category]) fail(`${name}: category must be one of ${Object.keys(CATEGORIES).join(", ")}`);
  if (meta.image) {
    if (!/^\/img\/[\w./-]+\.(webp|png|jpe?g)$/.test(meta.image)) fail(`${name}: image must be a file under /img/`);
    if (!fs.existsSync(path.join(PUBLIC, meta.image))) fail(`${name}: image ${meta.image} not found`);
    if (!meta.image_alt || !meta.image_alt_ne) fail(`${name}: an image needs image_alt and image_alt_ne`);
  }
  if (meta.share_image && !fs.existsSync(path.join(PUBLIC, meta.share_image))) fail(`${name}: share_image ${meta.share_image} not found`);
  return { ...meta, file: name, en: markdown(parts[0], name), ne: markdown(parts[1], name) };
}

function readArticles() {
  const articles = fs.readdirSync(SRC).filter((f) => f.endsWith(".md")).map((f) => parseArticle(path.join(SRC, f)));
  const seen = new Set();
  for (const a of articles) {
    if (seen.has(a.slug)) fail(`Two articles use the slug "${a.slug}"`);
    seen.add(a.slug);
  }
  // Newest first; same day: alphabetical by title so the order never changes at random.
  return articles.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));
}

// A small Markdown subset: paragraphs, ## headings, - lists, **bold**, *italic*,
// and a line ending in two spaces for a line break. Raw HTML is not allowed.
function markdown(src, name) {
  if (/<[a-z/!]/i.test(src)) fail(`${name}: HTML tags are not allowed in the article text`);
  const inline = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>");
  const out = [];
  for (const block of src.trim().split(/\n\s*\n/)) {
    const lines = block.split("\n");
    if (/^##\s/.test(block)) out.push(`<h2>${inline(block.replace(/^##\s+/, "").trim())}</h2>`);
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
const dateHtml = (a) => `<time datetime="${a.date}">${both("span", enDate(a.date), esc(a.date_ne))}</time>`;

// ---- Page shell from matches.html -----------------------------------------------

function shell() {
  const src = fs.readFileSync(path.join(PUBLIC, "matches.html"), "utf8").replace(/\r\n/g, "\n");
  const take = (re, what) => { const m = src.match(re); if (!m) fail(`matches.html: can't find ${what}`); return m; };
  const head = take(/^([\s\S]*?)<title>[\s\S]*?(<link rel="icon"[^>]*>)\n?([\s\S]*?<\/style>)/, "the head");
  const body = take(/<\/head><body[^>]*>([\s\S]*?)<main id="top">[\s\S]*?<\/main>([\s\S]*?)(<script[\s\S]*)<\/body><\/html>\s*$/, "the body");
  const scripts = body[3].split("\n").filter((l) => l.trim() && !l.includes("countdown.js")).join("\n");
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
    `<meta property="og:type" content="${type}"><meta property="og:site_name" content="Karnali Surkhet FC"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:image" content="${SITE}${image}"><meta property="og:image:alt" content="${esc(imageAlt)}"><meta name="twitter:card" content="summary_large_image">`,
    `  <link rel="canonical" href="${url}">`,
    `  <meta property="og:url" content="${url}">`,
    extraHead,
    `<link rel="stylesheet" href="${NEWS_CSS}">`,
    sh.icon,
  ].filter(Boolean).join("\n");
  let html = `${sh.start}${meta}\n${sh.style}\n</head><body class="page-news">\n${sh.header}<main id="top">\n${main}\n</main>${sh.footer}${scripts}\n</body></html>\n`;
  if (root) html = rootPaths(html);
  return html;
}

// ---- News index -------------------------------------------------------------------

function card(a, i) {
  const img = a.image || "/crest.webp";
  return `<article class="news-card${i === 0 ? " news-featured" : ""}" data-category="${a.category}">` +
    `<a class="news-card-link" href="news/${a.slug}.html">` +
    `<div class="news-card-media"><img src="${img.slice(1)}" alt="" ${sizeAttrs(img)} loading="${i === 0 ? "eager" : "lazy"}" decoding="async"></div>` +
    `<div class="news-card-body"><div class="label news-meta"><span>${CATEGORIES[a.category]}</span> · ${dateHtml(a)}</div>` +
    both("h2", esc(a.title), esc(a.title_ne)) +
    both("p", esc(a.summary), esc(a.summary_ne), "news-summary") +
    `<span class="news-more">Read article</span></div></a></article>`;
}

function indexPage(sh, articles) {
  const used = Object.keys(CATEGORIES).filter((c) => articles.some((a) => a.category === c));
  const filters = `<div class="news-filters" hidden><span class="news-filter-label">Filter by category</span>` +
    `<button type="button" class="news-filter" data-filter="all" aria-pressed="true">All</button>` +
    used.map((c) => `<button type="button" class="news-filter" data-filter="${c}" aria-pressed="false">${CATEGORIES[c]}</button>`).join("") + `</div>`;
  const main = `<section class="section news-index" style="background:#09271d;border-block:1px solid var(--line)"><div class="wrap">` +
    `<div class="section-head"><div><div class="label">Club news</div><h1 class="title">Latest<br><em>news.</em></h1></div>` +
    `<p class="sub">Announcements, signings and updates from Karnali Surkhet FC.</p></div>` +
    filters +
    `<div class="news-list">${articles.map(card).join("\n")}</div>` +
    `<p class="news-empty" hidden>No articles in this category yet.</p>` +
    `</div></section>`;
  const scripts = sh.scripts.replace(/(<script src="lang\.js)/, `<script src="${NEWS_JS}"></script>\n$1`);
  return page({
    sh, main, scripts, root: false, type: "website",
    title: "News | Karnali Surkhet FC", titleNe: "समाचार | कर्णाली सुर्खेत एफसी",
    description: "Latest news, announcements and signings from Karnali Surkhet FC, The Snow Leopards.",
    descriptionNe: "स्नो लेपर्ड्स, कर्णाली सुर्खेत एफसीका ताजा समाचार, घोषणा र खेलाडी अनुबन्ध।",
    url: `${SITE}/news.html`, image: SHARE_IMAGE, imageAlt: "Karnali Surkhet FC snow leopard crest",
  });
}

// ---- Article pages -------------------------------------------------------------------

function articlePage(sh, a) {
  const url = `${SITE}/news/${a.slug}.html`;
  const shareImage = a.share_image || SHARE_IMAGE;
  const fb = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(`${a.title} ${url}`)}`;
  const newTab = '<span class="sr-only"> (opens in a new tab)</span>';
  const figure = a.image
    ? `<figure class="news-figure"><img src="${a.image}" alt="${esc(a.image_alt)}" data-alt-ne="${esc(a.image_alt_ne)}" ${sizeAttrs(a.image)} loading="eager" decoding="async"></figure>`
    : "";
  const ld = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: a.title,
    description: a.summary,
    datePublished: a.date,
    image: [`${SITE}${shareImage}`],
    mainEntityOfPage: url,
    inLanguage: ["en", "ne"],
    author: { "@type": "Organization", name: "Karnali Surkhet FC", url: `${SITE}/` },
    publisher: { "@type": "Organization", name: "Karnali Surkhet FC", logo: { "@type": "ImageObject", url: `${SITE}/crest.webp` } },
  };
  const main = `<article class="section news-article"><div class="wrap news-wrap">` +
    `<p class="news-back"><a href="news.html">← All news</a></p>` +
    `<div class="label news-meta"><span>${CATEGORIES[a.category]}</span> · ${dateHtml(a)}</div>` +
    both("h1", esc(a.title), esc(a.title_ne), "news-title") +
    both("p", esc(a.summary), esc(a.summary_ne), "news-lede") +
    figure +
    `<div class="news-body" data-lang-only="en">\n${a.en}\n</div>` +
    `<div class="news-body" data-lang-only="ne" lang="ne" hidden>\n${a.ne}\n</div>` +
    `<div class="news-share"><span class="news-share-label">Share this article</span>` +
    `<a class="share-link" data-share="facebook" href="${esc(fb)}" target="_blank" rel="noopener noreferrer">Facebook${newTab}</a>` +
    `<a class="share-link" data-share="whatsapp" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">WhatsApp${newTab}</a></div>` +
    `</div></article>`;
  return page({
    sh, main, scripts: sh.scripts, root: true, type: "article",
    title: `${a.title} | Karnali Surkhet FC`, titleNe: `${a.title_ne} | कर्णाली सुर्खेत एफसी`,
    description: a.summary, descriptionNe: a.summary_ne, url,
    image: shareImage, imageAlt: a.share_image ? a.title : "Karnali Surkhet FC snow leopard crest",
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

function build() {
  const articles = readArticles();
  const sh = shell();
  const files = new Map();
  files.set("news.html", indexPage(sh, articles));
  for (const a of articles) files.set(`news/${a.slug}.html`, articlePage(sh, a));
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
