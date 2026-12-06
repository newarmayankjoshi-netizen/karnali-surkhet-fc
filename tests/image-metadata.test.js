// Published images must not carry hidden details about who made them.
// (Dec 2026: a news share picture exported from Canva contained the designer's
// name in pdf:Author, Canva account/design IDs and AI-content tags.)
// Plain Node test, run by `npm test` (node --test tests/image-metadata.test.js).
//
// Checks every image file that Firebase would publish (everything in public/,
// minus the real hosting.ignore rules from firebase.json) for:
//   - XMP metadata (`xmpmeta`), `pdf:Author`, or the word `Canva`
//   - Exif with personal or identifying fields (author, copyright, owner,
//     serial numbers, GPS location, comments, maker notes...). Harmless Exif
//     such as colour space and pixel size is allowed.
// Fix a failing image with `magick <file> -strip <file>`.
const { test, describe } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { isIgnored, PUBLIC } = require("./server");

const IMAGE = /\.(jpe?g|png|webp|gif|svg|ico|avif|heic|tiff?|bmp)$/i;
const TEXT_MARKERS = ["xmpmeta", "pdf:Author", "Canva"];

// Exif tags that can identify a person, a device or a place.
const PERSONAL_TAGS = {
  0x010e: "ImageDescription", 0x013b: "Artist", 0x8298: "Copyright", 0x8825: "GPS location",
  0x9286: "UserComment", 0x927c: "MakerNote", 0x9c9b: "XPTitle", 0x9c9c: "XPComment",
  0x9c9d: "XPAuthor", 0x9c9e: "XPKeywords", 0x9c9f: "XPSubject", 0xa430: "CameraOwnerName",
  0xa431: "BodySerialNumber", 0xa435: "LensSerialNumber", 0xa420: "ImageUniqueID", 0x02bc: "XMP (in Exif)",
};

/** Every file Firebase would publish, as paths relative to public/. */
function publishedFiles(dir = PUBLIC, rel = "") {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) {
      if (e.name === ".git" || e.name === "node_modules" || isIgnored(`${r}/x`)) continue;
      out.push(...publishedFiles(path.join(dir, e.name), r));
    } else if (e.isFile() && !isIgnored(r)) out.push(r);
  }
  return out;
}

/** Finds the Exif (TIFF) block inside a JPEG, PNG or WebP file, or null. */
function exifBlock(buf) {
  // JPEG: APP1 segment starting "Exif\0\0"
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 4 <= buf.length && buf[i] === 0xff) {
      const marker = buf[i + 1], len = buf.readUInt16BE(i + 2);
      if (marker === 0xda || marker === 0xd9) break; // image data starts
      if (marker === 0xe1 && buf.toString("latin1", i + 4, i + 10) === "Exif\0\0") return buf.subarray(i + 10, i + 2 + len);
      i += 2 + len;
    }
    return null;
  }
  // PNG: eXIf chunk
  if (buf.toString("latin1", 1, 4) === "PNG") {
    for (let i = 8; i + 8 <= buf.length;) {
      const len = buf.readUInt32BE(i), type = buf.toString("latin1", i + 4, i + 8);
      if (type === "eXIf") return buf.subarray(i + 8, i + 8 + len);
      i += 12 + len;
    }
    return null;
  }
  // WebP: EXIF chunk (sometimes with an "Exif\0\0" prefix)
  if (buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") {
    for (let i = 12; i + 8 <= buf.length;) {
      const type = buf.toString("latin1", i, i + 4), len = buf.readUInt32LE(i + 4);
      if (type === "EXIF") {
        const b = buf.subarray(i + 8, i + 8 + len);
        return b.toString("latin1", 0, 6) === "Exif\0\0" ? b.subarray(6) : b;
      }
      i += 8 + len + (len % 2);
    }
  }
  return null;
}

/** Names of personal Exif fields in a TIFF block (IFD0, Exif IFD, IFD1). */
function personalExifFields(tiff) {
  const order = tiff.toString("latin1", 0, 2);
  if (order !== "II" && order !== "MM") return ["unreadable Exif"];
  const le = order === "II";
  const u16 = o => (le ? tiff.readUInt16LE(o) : tiff.readUInt16BE(o));
  const u32 = o => (le ? tiff.readUInt32LE(o) : tiff.readUInt32BE(o));
  const found = new Set(), seen = new Set();
  const queue = [u32(4)];
  while (queue.length) {
    const ifd = queue.shift();
    if (!ifd || seen.has(ifd) || ifd + 2 > tiff.length) continue;
    seen.add(ifd);
    const count = u16(ifd);
    for (let n = 0; n < count; n++) {
      const e = ifd + 2 + n * 12;
      if (e + 12 > tiff.length) return [...found, "unreadable Exif"];
      const tag = u16(e);
      if (PERSONAL_TAGS[tag]) found.add(PERSONAL_TAGS[tag]);
      if (tag === 0x8769) queue.push(u32(e + 8)); // Exif sub-IFD
    }
    const next = ifd + 2 + count * 12;
    if (next + 4 <= tiff.length) queue.push(u32(next)); // IFD1 (thumbnail)
  }
  return [...found];
}

/** Everything wrong with one image's bytes (empty list = clean). */
function metadataProblems(buf) {
  const text = buf.toString("latin1");
  const problems = TEXT_MARKERS.filter(m => text.includes(m));
  const exif = exifBlock(buf);
  if (exif) problems.push(...personalExifFields(exif).map(f => `Exif ${f}`));
  return problems;
}

const images = publishedFiles().filter(f => IMAGE.test(f));

test("finds the published images (public/img/ and public/ itself), and none of the hidden ones", () => {
  for (const f of ["crest.webp", "favicon.png", "img/news/share-default.jpg", "img/news/bal-gopal-shahukhala-share.jpg"]) {
    assert.ok(images.includes(f), `${f} should be checked`);
  }
  assert.ok(images.every(f => !/^(tests|private|functions|news-src|scripts|node_modules)\//.test(f)), images.join(", "));
  assert.ok(!images.some(f => /\.(woff2?|ttf|otf)$/i.test(f)), "fonts are not images");
});

test("no published image contains XMP, Canva details or personal Exif fields", () => {
  const bad = images
    .map(f => [f, metadataProblems(fs.readFileSync(path.join(PUBLIC, f)))])
    .filter(([, p]) => p.length)
    .map(([f, p]) => `${f}: ${p.join(", ")}`);
  assert.deepStrictEqual(bad, [], `Strip these images (magick <file> -strip <file>):\n${bad.join("\n")}`);
});

describe("the check itself catches hidden details", () => {
  /** A minimal big-endian TIFF block with these tags in IFD0 (value 0). */
  function tiff(tags, le = false) {
    const b = Buffer.alloc(8 + 2 + tags.length * 12 + 4);
    b.write(le ? "II" : "MM", 0, "latin1");
    const w16 = (v, o) => (le ? b.writeUInt16LE(v, o) : b.writeUInt16BE(v, o));
    const w32 = (v, o) => (le ? b.writeUInt32LE(v, o) : b.writeUInt32BE(v, o));
    w16(42, 2); w32(8, 4); w16(tags.length, 8);
    tags.forEach((t, n) => { w16(t, 10 + n * 12); w16(3, 12 + n * 12); w32(1, 14 + n * 12); });
    return b;
  }
  const jpeg = t => {
    const app1 = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), t]);
    const head = Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, 0]);
    head.writeUInt16BE(app1.length + 2, 4);
    return Buffer.concat([head, app1, Buffer.from([0xff, 0xda, 0, 2, 0xff, 0xd9])]);
  };
  const webp = t => {
    const chunk = Buffer.alloc(8); chunk.write("EXIF", 0, "latin1"); chunk.writeUInt32LE(t.length, 4);
    const body = Buffer.concat([Buffer.from("WEBP", "latin1"), chunk, t, Buffer.alloc(t.length % 2)]);
    const riff = Buffer.alloc(8); riff.write("RIFF", 0, "latin1"); riff.writeUInt32LE(body.length, 4);
    return Buffer.concat([riff, body]);
  };
  const png = t => {
    const chunk = Buffer.alloc(8); chunk.writeUInt32BE(t.length, 0); chunk.write("eXIf", 4, "latin1");
    return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk, t, Buffer.alloc(4)]);
  };

  test("XMP from Canva (designer's name in pdf:Author) is caught", () => {
    const xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><pdf:Author>Some Designer</pdf:Author><xmp:CreatorTool>Canva</xmp:CreatorTool></x:xmpmeta>';
    const buf = Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.from(xmp, "latin1")]);
    assert.deepStrictEqual(metadataProblems(buf), ["xmpmeta", "pdf:Author", "Canva"]);
  });

  test("Exif Artist, Copyright and GPS location are caught in JPEG, WebP and PNG", () => {
    const t = tiff([0x013b, 0x8298, 0x8825]);
    for (const [kind, buf] of [["JPEG", jpeg(t)], ["WebP", webp(t)], ["PNG", png(t)]]) {
      assert.deepStrictEqual(metadataProblems(buf), ["Exif Artist", "Exif Copyright", "Exif GPS location"], kind);
    }
    assert.deepStrictEqual(metadataProblems(jpeg(tiff([0x9c9d], true))), ["Exif XPAuthor"], "little-endian Exif");
  });

  test("harmless Exif (colour space, pixel size) is allowed", () => {
    assert.deepStrictEqual(metadataProblems(jpeg(tiff([0x0112, 0xa001, 0xa002]))), []);
  });
});
