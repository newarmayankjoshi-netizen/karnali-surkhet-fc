// In-memory limits checked before the Cloudflare check, so a burst of junk requests from
// one source can't use up the allowance everyone else shares.
//
// The client key comes from X-Forwarded-For. Google's front end always adds the address it saw
// as the last entry. Behind Firebase Hosting that is Hosting's own proxy, shared by every
// visitor (measured on the live site, 6 Dec 2026), and the visitor is the entry before it.
// A direct call with no X-Forwarded-For has one entry: the caller's own address. Reading
// fastly-client-ip first also gave every visitor the same key, so it is no longer used. A direct caller can fake earlier entries
// to get new keys; the shared per-instance cap still bounds that. Addresses are hashed with a
// random per-instance key, kept in memory only and never logged or stored.
const { createHmac, randomBytes } = require("node:crypto");

const WINDOW_MS = 60_000;
const PER_CLIENT = 20; // TEMPORARY: same as the old shared gate until the visitor key is measured (lesson 25)
const PER_INSTANCE = 120;
const MAX_TRACKED = 5_000;

function clientKey(req) {
  const forwarded = req.get?.("x-forwarded-for") ?? req.headers?.["x-forwarded-for"];
  const entries = typeof forwarded === "string" ? forwarded.split(",").map(entry => entry.trim()).filter(Boolean) : [];
  const raw = (entries.length >= 2 ? entries[entries.length - 2] : entries[0]) || req.ip || "unknown";
  return raw.slice(0, 64);
}

function createClientLimiter({ perClient = PER_CLIENT, perInstance = PER_INSTANCE, windowMs = WINDOW_MS, maxTracked = MAX_TRACKED } = {}) {
  const secret = randomBytes(32);
  let windowEndsAt = 0;
  let total = 0;
  let clients = new Map();

  return function check(req, now = Date.now()) {
    if (now >= windowEndsAt) {
      windowEndsAt = now + windowMs;
      total = 0;
      clients = new Map();
    }
    const retryAfter = Math.ceil((windowEndsAt - now) / 1000);
    const id = createHmac("sha256", secret).update(clientKey(req)).digest("base64url");
    const count = clients.get(id) ?? 0;
    if (count >= perClient) return { allowed: false, retryAfter };
    if (total >= perInstance) return { allowed: false, retryAfter };
    // Too many distinct clients in one minute is itself a flood; stop tracking new ones.
    if (!clients.has(id) && clients.size >= maxTracked) return { allowed: false, retryAfter };
    clients.set(id, count + 1);
    total += 1;
    return { allowed: true };
  };
}

module.exports = { clientKey, createClientLimiter, PER_CLIENT, PER_INSTANCE, WINDOW_MS };
