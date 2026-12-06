// In-memory limits checked before the Cloudflare check, so a burst of junk requests from
// one source can't use up the allowance everyone else shares.
//
// The client key comes from the Hosting header (fastly-client-ip) or, for direct calls, the
// last X-Forwarded-For entry (the address Google's front end saw). A direct caller can fake
// these to get new keys; the shared per-instance cap still bounds that. Addresses are hashed
// with a random per-instance key, kept in memory only and never logged or stored.
const { createHmac, randomBytes } = require("node:crypto");

const WINDOW_MS = 60_000;
const PER_CLIENT = 6;
const PER_INSTANCE = 120;
const MAX_TRACKED = 5_000;

function clientKey(req) {
  const fastly = req.get?.("fastly-client-ip") ?? req.headers?.["fastly-client-ip"];
  const forwarded = req.get?.("x-forwarded-for") ?? req.headers?.["x-forwarded-for"];
  const last = typeof forwarded === "string" ? forwarded.split(",").pop().trim() : "";
  const raw = (typeof fastly === "string" && fastly.trim()) || last || req.ip || "unknown";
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
