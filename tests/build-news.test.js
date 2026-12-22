// News build script (scripts/build-news.js): turns news-src/articles/*.md into
// news.html, news/<slug>.html and the news part of sitemap.xml.
// Plain Node test, run by `npm test` (node --test tests/build-news.test.js).
//
// Nothing here touches the real site files: every build runs on a copy of the
// script in a temporary folder, with its own articles, matches.html and sitemap.xml.
const { test, describe, after } = require("node:test");
const assert = require("node:assert");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { markdown, imageSize } = require("../scripts/build-news.js");

const ROOT = path.join(__dirname, "..");
const PUBLIC = path.join(ROOT, "public");
const SCRIPT = path.join(ROOT, "scripts", "build-news.js");
const TEMPLATES = path.join(ROOT, "news-src", "templates");
const temps = [];
after(() => { for (const d of temps) fs.rmSync(d, { recursive: true, force: true }); });

/** A good article; pass `meta` to change or remove (undefined) fields, `body` to replace the text. */
function article(meta = {}, body) {
  const m = {
    title: "Test Article", title_ne: "परीक्षण लेख", slug: "test-article", date: "2026-12-05", date_ne: "२०८३ मंसिर १९",
    category: "club", summary: "A test summary.", summary_ne: "परीक्षण सारांश।", ...meta,
  };
  const head = Object.entries(m).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}: ${v}`).join("\n");
  return `---\n${head}\n---\n${body ?? "English text.\n\n<!-- ne -->\n\nनेपाली पाठ।"}\n`;
}

/** Creates a throwaway copy of the repo layout (scripts/, news-src/, public/) with these articles ({ "file.md": text }). */
function tempSite(articles) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ksfc-news-"));
  temps.push(dir);
  for (const d of ["scripts", "news-src/articles", "public/img/news"]) fs.mkdirSync(path.join(dir, d), { recursive: true });
  fs.copyFileSync(SCRIPT, path.join(dir, "scripts", "build-news.js"));
  fs.copyFileSync(path.join(ROOT, "scripts/news-media.js"), path.join(dir, "scripts/news-media.js"));
  fs.writeFileSync(path.join(dir, "news-src/media.json"), JSON.stringify({ videos: [], galleries: [], press: [] }));
  for (const f of ["matches.html", "sitemap.xml", "img/news/share-default.jpg", "crest.webp"]) fs.copyFileSync(path.join(PUBLIC, f), path.join(dir, "public", f));
  for (const [name, text] of Object.entries(articles)) fs.writeFileSync(path.join(dir, "news-src", "articles", name), text);
  return dir;
}

/** Runs the build script in a folder; returns its exit code and messages. */
function run(dir, ...args) {
  const r = spawnSync(process.execPath, [path.join(dir, "scripts", "build-news.js"), ...args], { cwd: dir, encoding: "utf8" });
  return { status: r.status, out: r.stdout + r.stderr };
}
// A temporary site keeps scripts/ and news-src/ at its root and the website in public/, like the repo.
const site = (dir, ...p) => path.join(dir, "public", ...p);
const read = (dir, f) => fs.readFileSync(site(dir, f), "utf8");

/** Fills every {{PLACEHOLDER}} in a template with something valid for that spot. */
function fillTemplate(text) {
  return text.replace(/\{\{([^}]*)\}\}/g, (_, p) => {
    if (p === "YYYY-MM-DD") return "2026-12-05";
    if (/[ऀ-ॿ]/.test(p) || /IN NEPALI|Nepali/.test(p)) return "परीक्षण";
    if (/^[a-z-]+$/.test(p)) return "sample"; // slug and file name parts
    return "Sample";
  });
}

test("the real news pages are up to date with news-src/articles (build-news.js --check)", () => {
  const r = spawnSync(process.execPath, [SCRIPT, "--check"], { cwd: ROOT, encoding: "utf8" });
  assert.strictEqual(r.status, 0, "News pages are out of date. Run: npm run build:news\n" + r.stdout + r.stderr);
});

describe("a valid article", () => {
  test("builds the list page, its own page and sitemap entries, and --check then passes", () => {
    const dir = tempSite({ "2026-12-05-test-article.md": article() });
    const r = run(dir);
    assert.strictEqual(r.status, 0, r.out);
    assert.ok(fs.existsSync(site(dir, "news", "test-article.html")));
    assert.match(read(dir, "news.html"), /href="news\/test-article\.html"/);
    assert.match(read(dir, "sitemap.xml"), /<loc>https:\/\/karnalisurkhetfc\.com\/news\/test-article\.html<\/loc>/);
    assert.match(read(dir, "sitemap.xml"), /<loc>https:\/\/karnalisurkhetfc\.com\/news\.html<\/loc><lastmod>2026-12-05<\/lastmod>/);
    assert.strictEqual(run(dir, "--check").status, 0);
  });

  test("building twice gives the same files (no duplicate sitemap entries)", () => {
    const dir = tempSite({ "a.md": article() });
    run(dir);
    const first = read(dir, "sitemap.xml");
    run(dir);
    assert.strictEqual(read(dir, "sitemap.xml"), first);
    assert.strictEqual(first.match(/\/news\.html</g).length, 1);
  });

  test("--check fails when a generated page was edited by hand, or a page has no article", () => {
    const dir = tempSite({ "a.md": article() });
    run(dir);
    fs.appendFileSync(site(dir, "news.html"), "<!-- hand edit -->");
    const edited = run(dir, "--check");
    assert.strictEqual(edited.status, 1);
    assert.match(edited.out, /out of date[\s\S]*news\.html/);

    run(dir);
    fs.writeFileSync(site(dir, "news", "old-article.html"), "old");
    const orphan = run(dir, "--check");
    assert.strictEqual(orphan.status, 1);
    assert.match(orphan.out, /news\/old-article\.html \(no article for it\)/);
    // A normal build removes the leftover page.
    assert.strictEqual(run(dir).status, 0);
    assert.ok(!fs.existsSync(site(dir, "news", "old-article.html")));
  });

  test("a photo and share picture appear on the card, the article and in previews", () => {
    const dir = tempSite({ "a.md": article({ image: "/img/news/share-default.jpg", image_alt: 'Crest & "logo"', image_alt_ne: "लोगो", share_image: "/img/news/share-default.jpg" }) });
    assert.strictEqual(run(dir).status, 0);
    const html = read(dir, "news/test-article.html");
    assert.match(html, /<figure class="news-figure"><img src="\/img\/news\/share-default\.jpg" alt="Crest &amp; &quot;logo&quot;" data-alt-ne="लोगो"/);
    assert.match(read(dir, "news.html"), /<div class="news-card-media"><img src="img\/news\/share-default\.jpg"/);
    // Without a photo, the list card shows the crest and the article has no figure.
    const plain = tempSite({ "a.md": article() });
    run(plain);
    assert.match(read(plain, "news.html"), /<div class="news-card-media"><img src="crest\.webp"/);
    assert.doesNotMatch(read(plain, "news/test-article.html"), /news-figure/);
  });

  test("Windows line endings in an article are fine", () => {
    const dir = tempSite({ "a.md": article().replace(/\n/g, "\r\n") });
    const r = run(dir);
    assert.strictEqual(r.status, 0, r.out);
    assert.match(read(dir, "news/test-article.html"), /<p>English text\.<\/p>/);
  });

  test("articles are listed newest first; on the same day, alphabetically by title", () => {
    const dir = tempSite({
      "1.md": article({ slug: "older", title: "Older", date: "2026-11-01" }),
      "2.md": article({ slug: "newest-b", title: "B newest", date: "2026-12-10" }),
      "3.md": article({ slug: "newest-a", title: "A newest", date: "2026-12-10" }),
    });
    assert.strictEqual(run(dir).status, 0);
    const order = [...read(dir, "news.html").matchAll(/href="news\/([a-z-]+)\.html"/g)].map(m => m[1]);
    assert.deepStrictEqual(order, ["newest-a", "newest-b", "older"]);
    assert.match(read(dir, "news.html"), /<article class="news-card news-featured" data-category="club">.*?<a class="news-card-link" href="news\/newest-a\.html">/);
    assert.strictEqual(read(dir, "news.html").match(/news-featured/g).length, 1);
  });

  test("only categories that have articles get a filter button", () => {
    const dir = tempSite({ "1.md": article({ category: "players" }), "2.md": article({ slug: "two", category: "partners" }) });
    run(dir);
    const filters = [...read(dir, "news.html").matchAll(/data-filter="([a-z]+)"/g)].map(m => m[1]);
    assert.deepStrictEqual(filters, ["all", "players", "partners"]);
  });

  test("article text is escaped, and quotes in titles cannot break the page's HTML", () => {
    const dir = tempSite({ "a.md": article({ title: 'Fish & "Chips"', summary: "Less > more" }, "Tom & Jerry's 5 > 3.\n<!-- ne -->\nनेपाली") });
    assert.strictEqual(run(dir).status, 0);
    const html = read(dir, "news/test-article.html");
    assert.match(html, /<title>Fish &amp; &quot;Chips&quot; \| Surkhet Karnali FC<\/title>/);
    assert.match(html, /<p>Tom &amp; Jerry's 5 &gt; 3\.<\/p>/);
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.strictEqual(ld.headline, 'Fish & "Chips"');
  });
});

describe("the build refuses bad articles and changes nothing", () => {
  const cases = [
    ["a missing title", article({ title: undefined }), /missing "title"/],
    ["a missing Nepali summary", article({ summary_ne: undefined }), /missing "summary_ne"/],
    ["a missing Nepali date", article({ date_ne: undefined }), /missing "date_ne"/],
    ["a slug with capitals", article({ slug: "Bad-Slug" }), /slug may only use/],
    ["a slug with spaces", article({ slug: "bad slug" }), /slug may only use/],
    ["a slug with a double hyphen", article({ slug: "bad--slug" }), /slug may only use/],
    ["a slug that tries to leave the news folder", article({ slug: "../index" }), /slug may only use/],
    ["an unknown category", article({ category: "transfers" }), /category must be one of club, players, coaching, partners, matches/],
    ["a badly written date", article({ date: "5 December 2026" }), /date must be YYYY-MM-DD/],
    ["an impossible date", article({ date: "2026-13-45" }), /date must be YYYY-MM-DD/],
    ["a {{PLACEHOLDER}} left in the details", article({ title: "Signs {{PLAYER NAME}}" }), /PLACEHOLDER/],
    ["a {{PLACEHOLDER}} left in the text", article({}, "Hello {{NAME}}.\n<!-- ne -->\nनमस्ते"), /PLACEHOLDER/],
    ["HTML in the English text", article({}, "Hi <script>alert(1)</script>\n<!-- ne -->\nनमस्ते"), /HTML tags are not allowed/],
    ["HTML in the Nepali text", article({}, "Hi\n<!-- ne -->\n<img src=x>"), /HTML tags are not allowed/],
    ["no Nepali text", article({}, "Only English."), /exactly one <!-- ne --> line/],
    ["two Nepali markers", article({}, "a\n<!-- ne -->\nb\n<!-- ne -->\nc"), /exactly one <!-- ne --> line/],
    ["no details block", "Just text\n<!-- ne -->\nपाठ\n", /must start with a --- block/],
    ["an unreadable details line", article().replace("category: club", "category club"), /can't read the line/],
    ["an image that doesn't exist", article({ image: "/img/news/missing.webp", image_alt: "x", image_alt_ne: "x" }), /Invalid or missing public asset: \/img\/news\/missing\.webp/],
    ["an image outside /img/", article({ image: "https://example.com/x.jpg", image_alt: "x", image_alt_ne: "x" }), /Invalid or missing public asset/],
    ["an image without a Nepali description", article({ image: "/img/news/share-default.jpg", image_alt: "x" }), /needs image_alt and image_alt_ne/],
    ["a share image that doesn't exist", article({ share_image: "/img/news/nope.jpg" }), /Invalid or missing public asset: \/img\/news\/nope\.jpg/],
  ];
  for (const [what, text, message] of cases) {
    test(`an article with ${what}`, () => {
      const dir = tempSite({ "bad.md": text });
      const sitemapBefore = read(dir, "sitemap.xml");
      const r = run(dir);
      assert.strictEqual(r.status, 1, r.out);
      assert.match(r.out, /News build failed: bad\.md/);
      assert.match(r.out, message);
      assert.ok(!fs.existsSync(site(dir, "news.html")), "nothing should be written");
      assert.strictEqual(read(dir, "sitemap.xml"), sitemapBefore);
    });
  }

  test("two articles with the same slug", () => {
    const dir = tempSite({ "a.md": article(), "b.md": article({ title: "Other" }) });
    const r = run(dir);
    assert.strictEqual(r.status, 1);
    assert.match(r.out, /Two articles use the slug "test-article"/);
    assert.ok(!fs.existsSync(site(dir, "news.html")));
  });

  test("--check also fails on a bad article", () => {
    const dir = tempSite({ "bad.md": article({ category: "x" }) });
    assert.strictEqual(run(dir, "--check").status, 1);
  });
});

describe("article text formatting (Markdown subset)", () => {
  test("paragraphs, headings, lists, bold, italic and line breaks", () => {
    assert.strictEqual(
      markdown("First line\nsame paragraph.\n\n## A heading\n\n- one\n- **two**\n\nLine  \nbreak and *italic*.", "t"),
      "<p>First line same paragraph.</p>\n<h2>A heading</h2>\n<ul><li>one</li><li><strong>two</strong></li></ul>\n<p>Line<br>break and <em>italic</em>.</p>");
  });
  test("a lone < used as a symbol is kept as text", () => {
    assert.strictEqual(markdown("Under 5 < 6 goals", "t"), "<p>Under 5 &lt; 6 goals</p>");
  });
  for (const html of ["<b>x</b>", "<a href=x>x</a>", "</p>", "<!-- comment -->", "<IFRAME src=x>"]) {
    test(`refuses HTML: ${html}`, () => assert.throws(() => markdown(html, "t.md"), /t\.md: HTML tags are not allowed/));
  }
});

describe("templates", () => {
  for (const file of fs.readdirSync(TEMPLATES).filter(f => f.endsWith(".md"))) {
    test(`${file} as it is (unfilled) is refused because of its {{placeholders}}`, () => {
      const r = run(tempSite({ [file]: fs.readFileSync(path.join(TEMPLATES, file), "utf8") }));
      assert.strictEqual(r.status, 1);
      assert.match(r.out, /PLACEHOLDER/);
    });

    test(`${file} with every {{placeholder}} filled in builds an article page`, () => {
      const filled = fillTemplate(fs.readFileSync(path.join(TEMPLATES, file), "utf8"));
      assert.ok(!filled.includes("{{"));
      const dir = tempSite({ [file]: filled });
      const r = run(dir);
      assert.strictEqual(r.status, 0, r.out);
      const pages = fs.readdirSync(site(dir, "news"));
      assert.strictEqual(pages.length, 1);
      const html = read(dir, "news/" + pages[0]);
      assert.match(html, /<h1 class="news-title" data-lang-only="en">[^<]*Sample/);
      assert.match(html, /<div class="news-body" data-lang-only="ne" lang="ne" hidden>\n<p>/);
      assert.ok(!html.includes("{{"));
      assert.match(read(dir, "sitemap.xml"), new RegExp(`/news/${pages[0].replace(".", "\\.")}<`));
    });
  }
});

// ---- Image sizes ---------------------------------------------------------------
// Cards and article photos carry the picture's real width and height (read by
// imageSize from the file's header) so the page doesn't jump while it loads.

/** A WebP file header of the given kind ("VP8 " lossy, "VP8L" lossless, "VP8X" extended) for a width × height picture. */
function webpHeader(kind, width, height) {
  const b = Buffer.alloc(40);
  b.write("RIFF", 0, "ascii"); b.writeUInt32LE(32, 4); b.write("WEBP", 8, "ascii"); b.write(kind, 12, "ascii"); b.writeUInt32LE(20, 16);
  if (kind === "VP8 ") {
    b.set([0x9d, 0x01, 0x2a], 23);
    b.writeUInt16LE(width | 0x4000, 26); b.writeUInt16LE(height | 0x8000, 28); // top 2 bits = upscaling hint, not part of the size
  } else if (kind === "VP8L") {
    b[20] = 0x2f;
    b.writeUInt32LE(((width - 1) | ((height - 1) << 14) | (1 << 28)) >>> 0, 21); // + "has alpha" bit
  } else {
    b[20] = 0x10; // alpha flag
    b.writeUIntLE(width - 1, 24, 3); b.writeUIntLE(height - 1, 27, 3);
  }
  return b;
}

/** A minimal JPEG header: segments before the frame header (SOFn) that gives the size. */
function jpegHeader(sof, width, height, { before = [] } = {}) {
  const seg = (marker, body) => { const h = Buffer.from([0xff, marker, 0, 0]); h.writeUInt16BE(body.length + 2, 2); return Buffer.concat([h, body]); };
  const frame = Buffer.alloc(15); frame[0] = 8; frame.writeUInt16BE(height, 1); frame.writeUInt16BE(width, 3); frame[5] = 3;
  return Buffer.concat([Buffer.from([0xff, 0xd8]), ...before.map(([m, body]) => seg(m, body)), seg(sof, frame), Buffer.from([0xff, 0xd9])]);
}

/** A temporary site whose build script reads pictures from it; returns imageSize for that folder. */
function imageSite(files) {
  const dir = tempSite({});
  for (const [rel, data] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(site(dir, rel)), { recursive: true });
    fs.writeFileSync(site(dir, rel), data);
  }
  return { dir, imageSize: require(path.join(dir, "scripts", "build-news.js")).imageSize };
}

const hasTool = (cmd) => spawnSync(cmd, ["-version"], { encoding: "utf8" }).status === 0;

describe("image sizes (imageSize)", () => {
  // Expected values are the files' known sizes (checked with an image viewer); news.spec.js also
  // compares imageSize with what the browser decodes for every picture on the site.
  const known = {
    "/crest.webp": [640, 640], "/crest-sm.webp": [160, 160], "/favicon.png": [48, 48],
    "/img/news/share-default.jpg": [1200, 630], "/img/news/a-new-era-share.jpg": [1200, 630],
    "/img/surkhet-clock-tower-800.webp": [800, 600], "/img/news/a-new-era-poster.webp": [1092, 1440],
    "/img/news/bal-gopal-shahukhala-head-coach-poster.webp": [676, 900], "/img/news/bal-gopal-shahukhala-head-coach-share.jpg": [1200, 630],
  };
  for (const [rel, size] of Object.entries(known)) {
    test(`reads ${rel} as ${size.join(" × ")}`, () => assert.deepStrictEqual(imageSize(rel), size));
  }

  test("reads lossy, lossless and extended WebP headers, including the largest sizes", () => {
    const { imageSize: size } = imageSite({
      "img/lossy.webp": webpHeader("VP8 ", 301, 157), "img/lossy-max.webp": webpHeader("VP8 ", 16383, 16383),
      "img/lossless.webp": webpHeader("VP8L", 301, 157), "img/lossless-max.webp": webpHeader("VP8L", 16384, 16384),
      "img/extended.webp": webpHeader("VP8X", 301, 157), "img/extended-big.webp": webpHeader("VP8X", 20000, 1),
    });
    assert.deepStrictEqual(size("/img/lossy.webp"), [301, 157]);
    assert.deepStrictEqual(size("/img/lossy-max.webp"), [16383, 16383]);
    assert.deepStrictEqual(size("/img/lossless.webp"), [301, 157]);
    assert.deepStrictEqual(size("/img/lossless-max.webp"), [16384, 16384]);
    assert.deepStrictEqual(size("/img/extended.webp"), [301, 157]);
    assert.deepStrictEqual(size("/img/extended-big.webp"), [20000, 1]);
  });

  test("reads baseline and progressive JPEGs, skipping the segments before the size (incl. Huffman tables)", () => {
    const exif = Buffer.concat([Buffer.from("Exif\0\0"), Buffer.alloc(200, 0xff)]); // 0xff bytes inside a segment must not be read as markers
    const { imageSize: size } = imageSite({
      "img/baseline.jpg": jpegHeader(0xc0, 640, 480, { before: [[0xe0, Buffer.from("JFIF\0")], [0xe1, exif], [0xc4, Buffer.alloc(20)]] }),
      "img/progressive.jpeg": jpegHeader(0xc2, 300, 1000, { before: [[0xdb, Buffer.alloc(65)], [0xc4, Buffer.alloc(30)], [0xcc, Buffer.alloc(4)]] }),
    });
    assert.deepStrictEqual(size("/img/baseline.jpg"), [640, 480]);
    assert.deepStrictEqual(size("/img/progressive.jpeg"), [300, 1000]);
  });

  test("reads WebP files made by the real encoder (lossless, and extended with metadata)", (t) => {
    if (!hasTool("cwebp") || !hasTool("webpmux")) return t.skip("cwebp/webpmux not installed");
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ksfc-webp-"));
    temps.push(dir);
    const out = (f) => path.join(dir, f);
    const ok = (cmd, args) => assert.strictEqual(spawnSync(cmd, args, { encoding: "utf8" }).status, 0, `${cmd} ${args.join(" ")}`);
    ok("cwebp", ["-quiet", "-lossless", "-resize", "301", "157", path.join(PUBLIC, "favicon.png"), "-o", out("lossless.webp")]);
    ok("cwebp", ["-quiet", "-q", "50", "-noalpha", "-resize", "301", "157", path.join(PUBLIC, "favicon.png"), "-o", out("lossy.webp")]);
    fs.writeFileSync(out("exif.bin"), "Exif\0\0test");
    ok("webpmux", ["-set", "exif", out("exif.bin"), out("lossy.webp"), "-o", out("extended.webp")]);
    const kinds = { "lossless.webp": "VP8L", "lossy.webp": "VP8 ", "extended.webp": "VP8X" };
    const files = {};
    for (const [f, kind] of Object.entries(kinds)) {
      const data = fs.readFileSync(out(f));
      assert.strictEqual(data.toString("ascii", 12, 16), kind, `${f} is a ${kind} WebP`);
      files[`img/${f}`] = data;
    }
    const { imageSize: size } = imageSite(files);
    for (const f of Object.keys(kinds)) assert.deepStrictEqual(size(`/img/${f}`), [301, 157], f);
  });

  test("refuses files it can't read, with a clear message", () => {
    const { imageSize: size } = imageSite({
      "img/anim.gif": Buffer.from("GIF89a\x10\x00\x10\x00", "latin1"),
      "img/drawing.svg": '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
      "img/empty.png": Buffer.alloc(0),
      "img/riff-wav.webp": Buffer.concat([Buffer.from("RIFF\0\0\0\0WAVEfmt "), Buffer.alloc(30)]),
      "img/webp-unknown-chunk.webp": Buffer.concat([Buffer.from("RIFF\0\0\0\0WEBPALPH"), Buffer.alloc(30)]),
      "img/jpeg-no-size.jpg": jpegHeader(0xc4, 1, 1).subarray(0, 30), // only a Huffman table, no frame header
    });
    for (const f of ["anim.gif", "drawing.svg", "empty.png", "riff-wav.webp", "webp-unknown-chunk.webp", "jpeg-no-size.jpg"]) {
      assert.throws(() => size(`/img/${f}`), new RegExp(`/img/${f.replace(".", "\\.")}: can't read the image size \\(use PNG, JPEG or WebP\\)`), f);
    }
  });
});

describe("image sizes in the built pages", () => {
  test("the card and the article photo carry the picture's real width and height", () => {
    const dir = tempSite({ "a.md": article({ image: "/img/news/share-default.jpg", image_alt: "x", image_alt_ne: "x" }) });
    assert.strictEqual(run(dir).status, 0);
    assert.match(read(dir, "news.html"), /<img src="img\/news\/share-default\.jpg" alt="" width="1200" height="630" /);
    assert.match(read(dir, "news/test-article.html"), /<figure class="news-figure"><img src="\/img\/news\/share-default\.jpg" [^>]* width="1200" height="630" /);
  });

  test("a lossless or extended WebP photo gets its size too", () => {
    for (const kind of ["VP8L", "VP8X"]) {
      const dir = tempSite({ "a.md": article({ image: "/img/news/photo.webp", image_alt: "x", image_alt_ne: "x" }) });
      fs.writeFileSync(site(dir, "img/news/photo.webp"), webpHeader(kind, 900, 1200));
      assert.strictEqual(run(dir).status, 0, kind);
      assert.match(read(dir, "news.html"), /<img src="img\/news\/photo\.webp" alt="" width="900" height="1200" /, kind);
      assert.match(read(dir, "news/test-article.html"), /<img src="\/img\/news\/photo\.webp" [^>]* width="900" height="1200" /, kind);
    }
  });

  test("an article without a photo shows the crest card at the crest's size (640 × 640)", () => {
    const dir = tempSite({ "a.md": article() });
    assert.strictEqual(run(dir).status, 0);
    assert.match(read(dir, "news.html"), /<img src="crest\.webp" alt="" width="640" height="640" /);
  });

  test("a photo whose size can't be read is refused and nothing is written", () => {
    const dir = tempSite({ "a.md": article({ image: "/img/news/fake.png", image_alt: "x", image_alt_ne: "x" }) });
    fs.writeFileSync(site(dir, "img/news/fake.png"), "GIF89a not really a PNG");
    const sitemapBefore = read(dir, "sitemap.xml");
    const r = run(dir);
    assert.strictEqual(r.status, 1, r.out);
    assert.match(r.out, /News build failed: \/img\/news\/fake\.png: can't read the image size \(use PNG, JPEG or WebP\)/);
    assert.ok(!fs.existsSync(site(dir, "news.html")), "nothing should be written");
    assert.strictEqual(read(dir, "sitemap.xml"), sitemapBefore);
  });
});
