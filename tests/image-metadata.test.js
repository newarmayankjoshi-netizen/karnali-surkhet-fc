// Published images must not carry hidden personal or account details.
// (5 Dec 2026: a news share picture exported from Canva contained the designer's
// name in pdf:Author and the club's Canva account and design IDs.)
// AI labels are kept on purpose (club decision, 8 Dec 2026; CLAUDE.md lesson 21):
// C2PA "content credentials" and the IPTC "trainedAlgorithmicMedia" tag say an
// image was made with an AI tool, and hold no personal data.
// Plain Node test, run by `npm test` (node --test tests/image-metadata.test.js).
//
// Checks every image file that Firebase would publish (everything in public/,
// minus the real hosting.ignore rules from firebase.json).
// Blocked:
//   - `pdf:Author` or the word `Canva` anywhere (also inside an SVG's C2PA manifest)
//   - XMP with anything beyond the AI label. An XMP packet may hold only the
//     <?xpacket?> / x:xmpmeta / rdf:RDF / rdf:Description wrapper (with its
//     xmlns declarations and rdf:about="") and Iptc4xmpExt:DigitalSourceType set
//     to an IPTC digital source type (http://cv.iptc.org/newscodes/digitalsourcetype/...).
//     Any other element, attribute, comment or text (dc:creator, xmp:CreatorTool,
//     xmpMM / photoshop document IDs...) fails, and so does XMP that can't be read.
//   - C2PA assertions that can name a person or a place (schema.org CreativeWork
//     author, CAWG identity / metadata, stds.exif, stds.iptc)
//   - Exif with personal or identifying fields (author, copyright, owner,
//     serial numbers, GPS location, comments, maker notes...). Harmless Exif
//     such as colour space and pixel size is allowed.
//   - JPEG comments and Photoshop / IPTC-IIM blocks, PNG text chunks, SVG
//     <metadata> other than a C2PA manifest or the XMP label, Inkscape file names
// Allowed: C2PA content credentials (`c2pa`, `jumbf`, incl. an SVG
// <c2pa:manifest>, whose signing certificates name the AI company) and AI markers
// (ChatGPT, OpenAI, Anthropic, the IPTC algorithmicMedia values).
// The AI labels on the current AI-made images are also required, so they can't be
// stripped by accident.
// Fix a failing image: `magick <file> -strip <file>`; for an AI-made image, add the
// label back: `magick <file> -strip -profile news-src/ai-label.xmp <file>`.
// An SVG: edit its <metadata> by hand (magick would turn it into a bitmap).
const { test, describe } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { isIgnored, PUBLIC, ROOT } = require("./server");

const IMAGE = /\.(jpe?g|png|webp|gif|svg|ico|avif|heic|tiff?|bmp)$/i;
const TEXT_MARKERS = ["pdf:Author", "Canva"];
// C2PA assertions whose content can identify a person or a place.
const C2PA_PERSONAL = ["stds.schema-org.CreativeWork", "cawg.identity", "cawg.metadata", "stds.exif", "stds.iptc"];
// Inkscape writes the designer's file names (often with their user name) into SVGs.
const SVG_MARKERS = ["sodipodi:docname", "inkscape:export-filename"];

// What an XMP packet may contain: the AI label and nothing else.
const XMP_ELEMENTS = new Set(["x:xmpmeta", "rdf:RDF", "rdf:Description"]);
const XMP_NAMESPACES = {
  x: "adobe:ns:meta/",
  rdf: "http://www.w3.org/1999/02/22-rdf-syntax-ns#",
  Iptc4xmpExt: "http://iptc.org/std/Iptc4xmpExt/2008-02-29/",
};
const DIGITAL_SOURCE_TYPE = /^http:\/\/cv\.iptc\.org\/newscodes\/digitalsourcetype\/[A-Za-z]+$/;
const AI_LABEL = "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia";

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

/** Other places JPEG and PNG files keep text: JPEG comments, Photoshop/IPTC-IIM, PNG text chunks. */
function otherTextBlocks(buf) {
  const found = [];
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 4 <= buf.length && buf[i] === 0xff) {
      const marker = buf[i + 1], len = buf.readUInt16BE(i + 2);
      if (marker === 0xda || marker === 0xd9) break;
      if (marker === 0xfe) found.push("JPEG comment");
      if (marker === 0xed) found.push("Photoshop/IPTC-IIM block");
      i += 2 + len;
    }
  } else if (buf.toString("latin1", 1, 4) === "PNG") {
    for (let i = 8; i + 8 <= buf.length;) {
      const len = buf.readUInt32BE(i), type = buf.toString("latin1", i + 4, i + 8);
      const keyword = buf.toString("latin1", i + 8, i + 8 + Math.min(len, 80)).split("\0")[0];
      // XMP in an iTXt chunk is checked by the XMP rule; any other text chunk is not allowed.
      if (/^(tEXt|zTXt|iTXt)$/.test(type) && !(type === "iTXt" && keyword === "XML:com.adobe.xmp")) found.push(`PNG text "${keyword}"`);
      i += 12 + len;
    }
  }
  return found;
}

/** What an XMP packet (or bare rdf:RDF block) holds beyond the AI label; empty list = only the label. */
function xmpExtras(packet) {
  const extras = [];
  let rest = packet.replace(/<\?xpacket\b[\s\S]*?\?>/g, "");
  // The label written as an element instead of an attribute.
  rest = rest.replace(/<Iptc4xmpExt:DigitalSourceType>([^<]*)<\/Iptc4xmpExt:DigitalSourceType>/g, (all, value) => {
    if (!DIGITAL_SOURCE_TYPE.test(value.trim())) extras.push(`Iptc4xmpExt:DigitalSourceType="${value.trim()}"`);
    return "";
  });
  const attrAllowed = (name, value) => {
    if (name.startsWith("xmlns:")) return XMP_NAMESPACES[name.slice(6)] === value;
    if (name === "rdf:about") return value === "";
    if (name === "Iptc4xmpExt:DigitalSourceType") return DIGITAL_SOURCE_TYPE.test(value);
    return false;
  };
  rest = rest.replace(/<(\/?)([^\s/>]+)([^>]*?)\/?>/g, (all, close, name, attrs) => {
    if (!XMP_ELEMENTS.has(name)) { extras.push(`<${name}>`); return ""; }
    const leftover = attrs.replace(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g, (a, attr, dq, sq) => {
      const value = dq ?? sq;
      if (!attrAllowed(attr, value)) extras.push(`${attr}="${value}"`);
      return "";
    });
    if (leftover.trim()) extras.push(`unreadable <${name}> attributes`);
    return "";
  });
  if (rest.trim()) extras.push(`text "${rest.trim().slice(0, 40)}"`);
  return extras;
}

const XMP_PACKET = /(?:<\?xpacket begin[\s\S]*?\?>\s*)?<x:xmpmeta\b[\s\S]*?<\/x:xmpmeta>(?:\s*<\?xpacket end[\s\S]*?\?>)?/g;
const RDF_BLOCK = /<rdf:RDF\b[\s\S]*?<\/rdf:RDF>/g;

/** The XMP packets in an image's text (latin1), and what's left once they're taken out. */
function xmpPackets(text) {
  const packets = [];
  let rest = text.replace(XMP_PACKET, p => { packets.push(p); return ""; });
  rest = rest.replace(RDF_BLOCK, p => { packets.push(p); return ""; });
  return { packets, rest };
}

/** Problems with the XMP in an image: anything beyond the AI label, or XMP that can't be read. */
function xmpProblems(buf, text) {
  const problems = [];
  const { packets, rest } = xmpPackets(text);
  for (const p of packets) {
    const extras = xmpExtras(p);
    if (extras.length) problems.push(`XMP beyond the AI label: ${extras.join(", ")}`);
  }
  if (/xmpmeta|xapmeta|<\?xpacket|<rdf:RDF/.test(rest)) problems.push("unreadable XMP");
  // UTF-16 XMP would hide from the latin1 checks above.
  if (buf.includes(Buffer.from("xmpmeta", "utf16le")) || buf.includes(Buffer.from("\0x\0m\0p\0m\0e\0t\0a", "latin1"))) problems.push("UTF-16 XMP");
  return problems;
}

/** The decoded C2PA manifests in an SVG (base64 inside <c2pa:manifest>). */
function svgManifests(text) {
  return [...text.matchAll(/<c2pa:manifest>([A-Za-z0-9+/=\s]*)<\/c2pa:manifest>/g)].map(m => Buffer.from(m[1], "base64").toString("latin1"));
}

/** Problems with an SVG's <metadata>: anything other than C2PA manifests and the XMP label. */
function svgMetadataProblems(text) {
  const problems = SVG_MARKERS.filter(m => text.includes(m));
  for (const [, inner] of text.matchAll(/<metadata\b[^>]*>([\s\S]*?)<\/metadata>/g)) {
    const rest = xmpPackets(inner).rest.replace(/<c2pa:manifest>[A-Za-z0-9+/=\s]*<\/c2pa:manifest>/g, "");
    if (rest.trim()) problems.push(`SVG metadata beyond C2PA and the AI label: "${rest.trim().slice(0, 40)}"`);
  }
  return problems;
}

/** Everything wrong with one image's bytes (empty list = clean). */
function metadataProblems(buf) {
  const text = buf.toString("latin1");
  const isSvg = /<svg[\s>]/.test(text.slice(0, 2000));
  const manifests = isSvg ? svgManifests(text) : [];
  const all = [text, ...manifests].join("\n");
  const problems = TEXT_MARKERS.filter(m => all.includes(m));
  problems.push(...C2PA_PERSONAL.filter(m => all.includes(m)).map(m => `C2PA ${m}`));
  problems.push(...xmpProblems(buf, text));
  if (isSvg) problems.push(...svgMetadataProblems(text));
  problems.push(...otherTextBlocks(buf));
  const exif = exifBlock(buf);
  if (exif) problems.push(...personalExifFields(exif).map(f => `Exif ${f}`));
  return problems;
}

/** The IPTC digital source types an image's XMP declares. */
function digitalSourceTypes(buf) {
  const types = [];
  for (const p of xmpPackets(buf.toString("latin1")).packets) {
    for (const m of p.matchAll(/Iptc4xmpExt:DigitalSourceType\s*=\s*"([^"]*)"|<Iptc4xmpExt:DigitalSourceType>([^<]*)</g)) types.push((m[1] ?? m[2]).trim());
  }
  return types;
}

const images = publishedFiles().filter(f => IMAGE.test(f));

test("finds the published images (public/img/ and public/ itself), and none of the hidden ones", () => {
  for (const f of ["crest.webp", "favicon.png", "img/news/share-default.jpg", "img/news/bal-gopal-shahukhala-head-coach-share.jpg", "img/pattern.svg"]) {
    assert.ok(images.includes(f), `${f} should be checked`);
  }
  assert.ok(images.every(f => !/^(tests|private|functions|news-src|scripts|node_modules)\//.test(f)), images.join(", "));
  assert.ok(!images.some(f => /\.(woff2?|ttf|otf)$/i.test(f)), "fonts are not images");
});

test("no published image contains personal or account details (Canva, pdf:Author, XMP beyond the AI label, personal Exif)", () => {
  const bad = images
    .map(f => [f, metadataProblems(fs.readFileSync(path.join(PUBLIC, f)))])
    .filter(([, p]) => p.length)
    .map(([f, p]) => `${f}: ${p.join(", ")}`);
  assert.deepStrictEqual(bad, [], "Strip these images (magick <file> -strip <file>; for an AI-made image add the label back with " +
    `-profile news-src/ai-label.xmp; for an SVG, edit its <metadata> by hand):\n${bad.join("\n")}`);
});

describe("AI labels the club keeps (club decision, 8 Dec 2026)", () => {
  test("news-src/ai-label.xmp holds only the trainedAlgorithmicMedia label", () => {
    const label = fs.readFileSync(path.join(ROOT, "news-src/ai-label.xmp"));
    assert.deepStrictEqual(metadataProblems(label), []);
    assert.deepStrictEqual(digitalSourceTypes(label), [AI_LABEL]);
  });

  for (const f of ["img/news/nfl-xtreme-partnership-poster.webp", "img/news/nfl-xtreme-partnership-share.jpg",
    "img/news/sumit-shrestha-poster.webp", "img/news/sumit-shrestha-share.jpg",
    "img/news/aman-pratap-adhikary-poster.webp", "img/news/aman-pratap-adhikary-share.jpg",
    "img/news/bal-gopal-shahukhala-head-coach-poster.webp", "img/news/bal-gopal-shahukhala-head-coach-share.jpg",
    "img/news/dharbendra-kunwar-poster.webp", "img/news/dharbendra-kunwar-share.jpg",
    "img/news/dharbendra-kunwar-city-star-poster.webp", "img/news/dharbendra-kunwar-city-star-share.jpg"]) {
    test(`${f} still says it is AI-made (IPTC trainedAlgorithmicMedia)`, () => {
      const buf = fs.readFileSync(path.join(PUBLIC, f));
      assert.deepStrictEqual(digitalSourceTypes(buf), [AI_LABEL]);
      // In the standard place readers look: a WebP "XMP " chunk or a JPEG APP1 XMP segment.
      const where = f.endsWith(".webp") ? "XMP " : "http://ns.adobe.com/xap/1.0/\0";
      assert.ok(buf.includes(Buffer.from(where, "latin1")), `XMP not in its standard place in ${f}`);
    });
  }

  test("img/pattern.svg keeps its C2PA content credentials", () => {
    const text = fs.readFileSync(path.join(PUBLIC, "img/pattern.svg"), "latin1");
    assert.match(text, /xmlns:c2pa="http:\/\/c2pa\.org\/manifest"/);
    const manifests = svgManifests(text);
    assert.strictEqual(manifests.length, 1, "one <c2pa:manifest> in <metadata>");
    assert.ok(manifests[0].startsWith("\0\0", 0) && manifests[0].slice(4, 8) === "jumb", "the manifest is a JUMBF box");
    for (const m of ["c2pa.claim.v2", "c2pa.signature", "c2pa.actions.v2"]) assert.ok(manifests[0].includes(m), `${m} missing from the manifest`);
  });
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
  /** A JPEG with one APPn/COM segment holding this text. */
  const jpegSegment = (marker, text) => {
    const data = Buffer.from(text, "latin1");
    const head = Buffer.from([0xff, 0xd8, 0xff, marker, 0, 0]);
    head.writeUInt16BE(data.length + 2, 4);
    return Buffer.concat([head, data, Buffer.from([0xff, 0xda, 0, 2, 0xff, 0xd9])]);
  };
  const jpegXmp = xmp => jpegSegment(0xe1, `http://ns.adobe.com/xap/1.0/\0${xmp}`);
  const webp = t => {
    const chunk = Buffer.alloc(8); chunk.write("EXIF", 0, "latin1"); chunk.writeUInt32LE(t.length, 4);
    const body = Buffer.concat([Buffer.from("WEBP", "latin1"), chunk, t, Buffer.alloc(t.length % 2)]);
    const riff = Buffer.alloc(8); riff.write("RIFF", 0, "latin1"); riff.writeUInt32LE(body.length, 4);
    return Buffer.concat([riff, body]);
  };
  const pngChunk = (type, data) => {
    const head = Buffer.alloc(8); head.writeUInt32BE(data.length, 0); head.write(type, 4, "latin1");
    return Buffer.concat([head, data, Buffer.alloc(4)]);
  };
  const pngOf = (...chunks) => {
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(450, 0); ihdr.writeUInt32BE(593, 4); ihdr[8] = 8; ihdr[9] = 2;
    return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      pngChunk("IHDR", ihdr), ...chunks, pngChunk("IEND", Buffer.alloc(0))]);
  };
  const png = t => pngOf(pngChunk("eXIf", t));

  const labelOnly = fs.readFileSync(path.join(ROOT, "news-src/ai-label.xmp"), "latin1");
  /** The label packet with something extra inside rdf:Description (as attributes) or after it (as elements). */
  const withAttrs = attrs => labelOnly.replace('Iptc4xmpExt:DigitalSourceType=', `${attrs} Iptc4xmpExt:DigitalSourceType=`);
  const withElements = els => labelOnly.replace("</rdf:RDF>", `<rdf:Description rdf:about="">${els}</rdf:Description></rdf:RDF>`);

  test("XMP from Canva (designer's name, account and document IDs) is caught", () => {
    // Shaped like the 5 Dec 2026 coach poster before stripping.
    const xmp = '<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
      '<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:xmp="http://ns.adobe.com/xap/1.0/"' +
      ' xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/" Iptc4xmpExt:DigitalSourceType="http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia">' +
      "<dc:creator><rdf:Seq><rdf:li>Some Designer</rdf:li></rdf:Seq></dc:creator><pdf:Author>Some Designer</pdf:Author>" +
      "<xmp:CreatorTool>Canva (Renderer) doc=DAGx1234 user=UAF5678 brand=BAE9012</xmp:CreatorTool></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end=\"w\"?>";
    const problems = metadataProblems(jpegXmp(xmp));
    for (const m of ["pdf:Author", "Canva"]) assert.ok(problems.includes(m), `${m} not caught: ${problems}`);
    const xmpProblem = problems.find(p => p.startsWith("XMP beyond the AI label"));
    assert.ok(xmpProblem, `extra XMP not caught: ${problems}`);
    for (const m of ["xmlns:dc=", "xmlns:pdf=", "<dc:creator>", "<rdf:li>", "<pdf:Author>", "<xmp:CreatorTool>"]) assert.ok(xmpProblem.includes(m), `${m} not reported: ${xmpProblem}`);
  });

  test("XMP with only the IPTC AI label passes, in JPEG, WebP, PNG and SVG, as an attribute or an element", () => {
    assert.deepStrictEqual(metadataProblems(jpegXmp(labelOnly)), [], "JPEG");
    const chunk = Buffer.alloc(8); chunk.write("XMP ", 0, "latin1"); chunk.writeUInt32LE(labelOnly.length, 4);
    const body = Buffer.concat([Buffer.from("WEBP", "latin1"), chunk, Buffer.from(labelOnly, "latin1"), Buffer.alloc(labelOnly.length % 2)]);
    const riff = Buffer.alloc(8); riff.write("RIFF", 0, "latin1"); riff.writeUInt32LE(body.length, 4);
    assert.deepStrictEqual(metadataProblems(Buffer.concat([riff, body])), [], "WebP");
    assert.deepStrictEqual(metadataProblems(pngOf(pngChunk("iTXt", Buffer.from(`XML:com.adobe.xmp\0\0\0\0\0${labelOnly}`, "latin1")))), [], "PNG");
    assert.deepStrictEqual(metadataProblems(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg"><metadata>${labelOnly}</metadata></svg>`)), [], "SVG");
    const asElement = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" ' +
      'xmlns:Iptc4xmpExt="http://iptc.org/std/Iptc4xmpExt/2008-02-29/"><Iptc4xmpExt:DigitalSourceType>http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia' +
      "</Iptc4xmpExt:DigitalSourceType></rdf:Description></rdf:RDF></x:xmpmeta>";
    assert.deepStrictEqual(metadataProblems(jpegXmp(asElement)), [], "label as an element");
    assert.deepStrictEqual(digitalSourceTypes(jpegXmp(asElement)), ["http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia"]);
  });

  test("anything added to the label packet is caught: other properties, IDs, tools, comments, text, odd values", () => {
    const cases = {
      "document ID": withAttrs('xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/" xmpMM:DocumentID="xmp.did:1234"'),
      "Photoshop property": withAttrs('xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" photoshop:AuthorsPosition="Designer"'),
      "creator tool": withAttrs('xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmp:CreatorTool="Photoshop"'),
      "XMP toolkit name": labelOnly.replace('xmlns:x="adobe:ns:meta/"', 'xmlns:x="adobe:ns:meta/" x:xmptk="Image::ExifTool 13.0"'),
      "dc:creator element": withElements('<dc:creator xmlns:dc="http://purl.org/dc/elements/1.1/">A Person</dc:creator>'),
      "rdf:about pointing somewhere": labelOnly.replace('rdf:about=""', 'rdf:about="uuid:faf5bdd5-ba3d-11da-ad31-d33d75182f1b"'),
      "Iptc4xmpExt namespace on another address": labelOnly.replace("http://iptc.org/std/Iptc4xmpExt/2008-02-29/", "http://example.com/x/"),
      "source type that isn't an IPTC code": labelOnly.replace(AI_LABEL, "https://example.com/made-by/a-person"),
      "XML comment": labelOnly.replace("</rdf:RDF>", "<!-- exported by a.person@example.com --></rdf:RDF>"),
      "stray text": labelOnly.replace("</rdf:RDF>", "Some Designer</rdf:RDF>"),
    };
    for (const [name, xmp] of Object.entries(cases)) {
      const problems = metadataProblems(jpegXmp(xmp));
      assert.ok(problems.some(p => p.startsWith("XMP beyond the AI label")), `${name} not caught: ${problems}`);
    }
  });

  test("XMP that can't be read (cut off, UTF-16, old xapmeta) is caught", () => {
    assert.ok(metadataProblems(jpegXmp(labelOnly.slice(0, 200))).includes("unreadable XMP"), "cut off");
    assert.ok(metadataProblems(jpegXmp('<x:xapmeta xmlns:x="adobe:ns:meta/"></x:xapmeta>')).includes("unreadable XMP"), "xapmeta");
    assert.ok(metadataProblems(jpegSegment(0xe1, `http://ns.adobe.com/xap/1.0/\0${Buffer.from(labelOnly, "utf16le").toString("latin1")}`)).includes("UTF-16 XMP"), "UTF-16");
  });

  // Like the OpenAI-generated poster behind the 8 Dec 2026 partnership news before it was resized:
  // a C2PA manifest store (JUMBF "caBX" chunk) naming OpenAI / ChatGPT plus the IPTC AI source type.
  test("C2PA content credentials and AI markers (ChatGPT, OpenAI, Anthropic, IPTC algorithmicMedia) pass", () => {
    const jumbf = Buffer.from("\0\0\0\x40jumb\0\0\0\x18jumdc2pa\0\x11\0\x10urn:c2pa:test\0" +
      "c2pa.actions.v2 softwareAgent GPT-4o ChatGPT OpenAI API self#jumbf=c2pa.assertions " +
      "digitalSourceType http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia c2pa.signature OpenAI OpCo, LLC", "latin1");
    assert.deepStrictEqual(metadataProblems(pngOf(pngChunk("caBX", jumbf))), [], "PNG caBX");
    assert.deepStrictEqual(metadataProblems(jpegSegment(0xeb, `JP\0\0${jumbf.toString("latin1")}`)), [], "JPEG APP11");
    const manifest = Buffer.from("\0\0\0\x40jumb\0\0\0\x1ejumdc2pa c2pa.claim.v2 com.anthropic.claude.provided Anthropic, PBC c2pa.signature").toString("base64");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:c2pa="http://c2pa.org/manifest"><path d="M0 0h1"/><metadata><c2pa:manifest>${manifest}</c2pa:manifest></metadata></svg>`;
    assert.deepStrictEqual(metadataProblems(Buffer.from(svg)), [], "SVG <c2pa:manifest>");
  });

  test("C2PA assertions that can name a person (CreativeWork author, CAWG identity, stds.exif) are caught, also inside an SVG manifest", () => {
    const jumbf = name => Buffer.from(`\0\0\0\x40jumb\0\0\0\x18jumdc2pa\0 ${name} author A Person`, "latin1");
    for (const m of ["stds.schema-org.CreativeWork", "cawg.identity", "cawg.metadata", "stds.exif", "stds.iptc"]) {
      assert.deepStrictEqual(metadataProblems(pngOf(pngChunk("caBX", jumbf(m)))), [`C2PA ${m}`], m);
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><metadata><c2pa:manifest>${jumbf("stds.schema-org.CreativeWork Canva").toString("base64")}</c2pa:manifest></metadata></svg>`;
    assert.deepStrictEqual(metadataProblems(Buffer.from(svg)), ["Canva", "C2PA stds.schema-org.CreativeWork"], "decoded from base64 in an SVG");
  });

  test("SVG metadata other than C2PA and the label (Inkscape/Creative Commons details, file names) is caught", () => {
    const inkscape = '<svg xmlns="http://www.w3.org/2000/svg" sodipodi:docname="poster.svg" inkscape:export-filename="/Users/someone/poster.png"><metadata>' +
      '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><cc:Work xmlns:cc="http://creativecommons.org/ns#"><dc:creator xmlns:dc="http://purl.org/dc/elements/1.1/">A Person</dc:creator></cc:Work></rdf:RDF>' +
      "</metadata></svg>";
    const problems = metadataProblems(Buffer.from(inkscape));
    for (const m of ["sodipodi:docname", "inkscape:export-filename"]) assert.ok(problems.includes(m), `${m} not caught: ${problems}`);
    assert.ok(problems.some(p => p.startsWith("XMP beyond the AI label") && p.includes("<cc:Work>") && p.includes("<dc:creator>")), `rdf:RDF details not caught: ${problems}`);
    const plain = '<svg xmlns="http://www.w3.org/2000/svg"><metadata><author>A Person</author></metadata></svg>';
    assert.ok(metadataProblems(Buffer.from(plain)).some(p => p.startsWith("SVG metadata beyond")), "plain <metadata> text");
  });

  test("JPEG comments, Photoshop/IPTC-IIM blocks and PNG text chunks are caught", () => {
    assert.deepStrictEqual(metadataProblems(jpegSegment(0xfe, "made by A Person")), ["JPEG comment"]);
    assert.deepStrictEqual(metadataProblems(jpegSegment(0xed, "Photoshop 3.0\08BIM\x04\x04 By-line A Person")), ["Photoshop/IPTC-IIM block"]);
    assert.deepStrictEqual(metadataProblems(pngOf(pngChunk("tEXt", Buffer.from("Author\0A Person", "latin1")))), ['PNG text "Author"']);
  });

  test("a picture with no metadata at all passes", () => {
    assert.deepStrictEqual(metadataProblems(pngOf()), []);
  });

  test("Exif Artist, Copyright and GPS location are caught in JPEG, WebP and PNG", () => {
    const t = tiff([0x013b, 0x8298, 0x8825]);
    for (const [kind, buf] of [["JPEG", jpeg(t)], ["WebP", webp(t)], ["PNG", png(t)]]) {
      assert.deepStrictEqual(metadataProblems(buf), ["Exif Artist", "Exif Copyright", "Exif GPS location"], kind);
    }
    assert.deepStrictEqual(metadataProblems(jpeg(tiff([0x9c9d], true))), ["Exif XPAuthor"], "little-endian Exif");
  });

  test("personal Exif is still caught next to an allowed AI label", () => {
    const app1Exif = jpeg(tiff([0x013b])).subarray(2, -6); // the Exif APP1 segment alone
    const buf = Buffer.concat([jpegXmp(labelOnly).subarray(0, -6), app1Exif, Buffer.from([0xff, 0xda, 0, 2, 0xff, 0xd9])]);
    assert.deepStrictEqual(metadataProblems(buf), ["Exif Artist"]);
  });

  test("harmless Exif (colour space, pixel size) is allowed", () => {
    assert.deepStrictEqual(metadataProblems(jpeg(tiff([0x0112, 0xa001, 0xa002]))), []);
  });
});
