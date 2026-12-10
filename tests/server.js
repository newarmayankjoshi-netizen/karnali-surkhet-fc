// A small local web server that behaves like Firebase Hosting for this site,
// using the real settings in firebase.json: the same security headers, the
// same hidden (ignored) files, the same rewrites and the same 404 page.
// The contact form API (/api/contact) is not served here; tests fake it.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const config = JSON.parse(fs.readFileSync(path.join(ROOT, "firebase.json"), "utf8")).hosting;
// The published folder, exactly as firebase.json names it ("public").
const PUBLIC = path.join(ROOT, config.public);
const PORT = Number(process.env.PORT || 4173);

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg",
  ".pdf": "application/pdf", ".zip": "application/zip", ".jpeg": "image/jpeg",
  ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8",
};

// Turn Firebase's glob patterns (**, *, @(a|b)) into regular expressions.
function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*" && glob[i + 1] === "*") {
      i++;
      if (glob[i + 1] === "/") { re += "(?:.*/)?"; i++; } // "**/" = any folders, or none
      else re += ".*";
    }
    else if (c === "*") re += "[^/]*";
    else if (c === "@" && glob[i + 1] === "(") { const end = glob.indexOf(")", i); re += "(" + glob.slice(i + 2, end) + ")"; i = end; }
    else re += c.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp("^/?" + re + "$");
}
const ignored = config.ignore.map(globToRegExp);
// Match Firebase exactly: only the patterns in firebase.json hide files.
// (Firebase's "**/.*" hides dot-files but NOT files inside dot-folders like
// .claude/, so this must not add any extra hiding of its own.)
const isIgnored = rel => ignored.some(re => re.test(rel));

function headersFor(urlPath) {
  const out = {};
  for (const rule of config.headers || []) {
    if (globToRegExp(rule.source).test(urlPath.replace(/^\//, ""))) for (const h of rule.headers) out[h.key] = h.value;
  }
  // Browsers treat localhost specially; this directive only matters on https.
  if (out["Content-Security-Policy"]) out["Content-Security-Policy"] = out["Content-Security-Policy"].replace(/;\s*upgrade-insecure-requests/, "");
  return out;
}

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  const rewrite = (config.rewrites || []).find(r => r.source === urlPath && r.destination);
  if (rewrite) urlPath = rewrite.destination;
  if (urlPath.endsWith("/")) urlPath += "index.html";
  const rel = urlPath.replace(/^\/+/, "");
  const file = path.join(PUBLIC, rel);
  const exists = file.startsWith(PUBLIC + path.sep) && !isIgnored(rel) && fs.existsSync(file) && fs.statSync(file).isFile();
  if (!exists) {
    res.writeHead(404, { ...headersFor("/404.html"), "Content-Type": TYPES[".html"] });
    return res.end(fs.readFileSync(path.join(PUBLIC, "404.html")));
  }
  res.writeHead(200, { ...headersFor(urlPath), "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

if (require.main === module) server.listen(PORT, () => console.log(`Test server on http://localhost:${PORT}`));
module.exports = { server, isIgnored, ROOT, PUBLIC, config };
