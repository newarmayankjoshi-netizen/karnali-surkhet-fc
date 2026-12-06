// The in-memory limit checked before Cloudflare: per client and per warm instance, so one
// source flooding junk requests can't use up the allowance real visitors share.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { test } = require("node:test");
const { clientKey, createClientLimiter, PER_CLIENT, PER_INSTANCE, WINDOW_MS } = require("../client-limit");

const from = (ip, extra = {}) => ({ headers: { "fastly-client-ip": ip, ...extra } });
const start = Date.UTC(2026, 11, 6, 12);

test("the defaults are 6 per client and 120 per instance each minute", () => {
  assert.equal(PER_CLIENT, 6);
  assert.equal(PER_INSTANCE, 120);
  assert.equal(WINDOW_MS, 60_000);
  const check = createClientLimiter();
  for (let i = 0; i < 6; i++) assert.deepEqual(check(from("203.0.113.1"), start), { allowed: true });
  assert.equal(check(from("203.0.113.1"), start).allowed, false);
});

test("a client over its limit is refused while other clients are unaffected", () => {
  const check = createClientLimiter({ perClient: 3, perInstance: 100 });
  for (let i = 0; i < 3; i++) assert.equal(check(from("203.0.113.1"), start + i).allowed, true);
  const refused = check(from("203.0.113.1"), start + 1_000);
  assert.equal(refused.allowed, false);
  assert.equal(refused.retryAfter, 59, "seconds until the window ends");
  // Further tries stay refused, and refusals don't use up anyone else's allowance.
  for (let i = 0; i < 20; i++) assert.equal(check(from("203.0.113.1"), start + 2_000).allowed, false);
  for (let i = 0; i < 3; i++) assert.equal(check(from("198.51.100.7"), start + 2_000).allowed, true);
  assert.equal(check(from("198.51.100.7"), start + 2_000).allowed, false);
  assert.equal(check(from("192.0.2.9"), start + 2_000).allowed, true);
});

test("the per-instance cap stops many different clients", () => {
  const check = createClientLimiter({ perClient: 2, perInstance: 5 });
  for (let i = 0; i < 5; i++) assert.equal(check(from("203.0.113." + i), start).allowed, true);
  const capped = check(from("198.51.100.1"), start + 30_000);
  assert.equal(capped.allowed, false);
  assert.equal(capped.retryAfter, 30);
  // A client with allowance left is also stopped by the shared cap.
  assert.equal(check(from("203.0.113.0"), start + 30_000).allowed, false);
});

test("everything resets when the window ends", () => {
  const check = createClientLimiter({ perClient: 2, perInstance: 3 });
  assert.equal(check(from("203.0.113.1"), start).allowed, true);
  assert.equal(check(from("203.0.113.1"), start).allowed, true);
  assert.equal(check(from("198.51.100.1"), start).allowed, true);
  assert.equal(check(from("203.0.113.1"), start + 59_999).allowed, false);
  assert.equal(check(from("192.0.2.1"), start + 59_999).allowed, false);
  assert.equal(check(from("203.0.113.1"), start + 59_999).retryAfter, 1);
  // A new window starts exactly at the end of the old one.
  assert.equal(check(from("203.0.113.1"), start + 60_000).allowed, true);
  assert.equal(check(from("203.0.113.1"), start + 60_000).allowed, true);
  assert.equal(check(from("192.0.2.1"), start + 60_000).allowed, true);
  assert.equal(check(from("203.0.113.1"), start + 60_000).allowed, false);
  // A custom window length is respected.
  const short = createClientLimiter({ perClient: 1, windowMs: 10_000 });
  assert.equal(short(from("203.0.113.1"), start).allowed, true);
  assert.deepEqual(short(from("203.0.113.1"), start), { allowed: false, retryAfter: 10 });
  assert.equal(short(from("203.0.113.1"), start + 10_000).allowed, true);
});

test("once maxTracked clients are seen in a window, new clients are refused but known ones continue", () => {
  const check = createClientLimiter({ perClient: 3, perInstance: 1_000, maxTracked: 4 });
  for (let i = 0; i < 4; i++) assert.equal(check(from("203.0.113." + i), start).allowed, true);
  const untracked = check(from("198.51.100.1"), start + 15_000);
  assert.deepEqual(untracked, { allowed: false, retryAfter: 45 });
  assert.equal(check(from("198.51.100.2"), start).allowed, false);
  assert.equal(check(from("203.0.113.0"), start).allowed, true, "already-tracked clients keep their allowance");
  // The next window starts with an empty list.
  assert.equal(check(from("198.51.100.1"), start + 60_000).allowed, true);
});

test("the client key prefers Hosting's fastly-client-ip, then the last X-Forwarded-For entry, then req.ip", () => {
  assert.equal(clientKey({ headers: { "fastly-client-ip": "203.0.113.5", "x-forwarded-for": "198.51.100.1" }, ip: "192.0.2.1" }), "203.0.113.5");
  assert.equal(clientKey({ headers: { "x-forwarded-for": "198.51.100.1, 198.51.100.2" }, ip: "192.0.2.1" }), "198.51.100.2");
  assert.equal(clientKey({ headers: {}, ip: "192.0.2.1" }), "192.0.2.1");
  assert.equal(clientKey({ headers: {} }), "unknown");
  assert.equal(clientKey({}), "unknown");
  // Blank headers fall through to the next source.
  assert.equal(clientKey({ headers: { "fastly-client-ip": "  ", "x-forwarded-for": "198.51.100.3" } }), "198.51.100.3");
  assert.equal(clientKey({ headers: { "x-forwarded-for": "198.51.100.1, " }, ip: "192.0.2.1" }), "192.0.2.1");
  // Express's req.get() is used when present (it matches header names in any case).
  const express = { get: name => ({ "fastly-client-ip": "203.0.113.9" })[name.toLowerCase()], headers: {} };
  assert.equal(clientKey(express), "203.0.113.9");
});

test("a faked leading X-Forwarded-For entry doesn't give a client a new allowance", () => {
  assert.equal(clientKey({ headers: { "x-forwarded-for": "1.2.3.4, 203.0.113.8" } }), "203.0.113.8");
  const check = createClientLimiter({ perClient: 2 });
  assert.equal(check({ headers: { "x-forwarded-for": "203.0.113.8" } }, start).allowed, true);
  assert.equal(check({ headers: { "x-forwarded-for": "10.0.0.1, 203.0.113.8" } }, start).allowed, true);
  assert.equal(check({ headers: { "x-forwarded-for": "10.0.0.2,203.0.113.8" } }, start).allowed, false);
  assert.equal(check({ headers: { "x-forwarded-for": "anything, 10.0.0.3 ,  203.0.113.8 " } }, start).allowed, false);
});

test("client keys are capped at 64 characters", () => {
  const long = "a".repeat(64);
  assert.equal(clientKey(from(long + "b".repeat(500))), long);
  assert.equal(clientKey({ headers: { "x-forwarded-for": "x, " + long + "zzz" } }), long);
  assert.equal(clientKey({ headers: {}, ip: long + "c" }), long);
  // Values that differ only after 64 characters count as the same client.
  const check = createClientLimiter({ perClient: 1 });
  assert.equal(check(from(long + "1"), start).allowed, true);
  assert.equal(check(from(long + "2"), start).allowed, false);
});

test("raw IP addresses are never kept: only per-instance HMACs are stored", t => {
  const hmacs = [];
  const real = crypto.createHmac;
  t.mock.method(crypto, "createHmac", (algorithm, key) => {
    const hmac = real(algorithm, key);
    const update = hmac.update.bind(hmac);
    hmac.update = data => { hmacs.push({ algorithm, keyLength: key.length, data: String(data) }); return update(data); };
    return hmac;
  });
  // client-limit.js took its createHmac reference at load time, so load a fresh copy to watch it.
  const modulePath = require.resolve("../client-limit");
  delete require.cache[modulePath];
  t.after(() => { delete require.cache[modulePath]; });
  const fresh = require("../client-limit");
  const check = fresh.createClientLimiter({ perClient: 1 });
  // Watch what the limiter puts in its in-memory table (only during this one call).
  const stored = [];
  const set = Map.prototype.set;
  Map.prototype.set = function (key, value) { stored.push(key); return set.call(this, key, value); };
  let first;
  try { first = check(from("203.0.113.77"), start); } finally { Map.prototype.set = set; }
  assert.equal(first.allowed, true);
  assert.equal(stored.length, 1);
  assert.match(stored[0], /^[A-Za-z0-9_-]{43}$/, "a base64url SHA-256 HMAC");
  assert.equal(stored[0].includes("203.0.113.77"), false);
  assert.notEqual(stored[0], crypto.createHash("sha256").update("203.0.113.77").digest("base64url"), "not a plain (guessable) hash");
  assert.equal(hmacs.length, 1);
  assert.deepEqual(hmacs[0], { algorithm: "sha256", keyLength: 32, data: "203.0.113.77" });
  // The limiter keeps nothing that can be read from outside: just a function.
  assert.equal(typeof check, "function");
  assert.deepEqual(Object.keys(check), []);
  // Results never echo the address back.
  const refused = check(from("203.0.113.77"), start);
  assert.equal(JSON.stringify(refused).includes("203.0.113"), false);
  // Each instance uses its own random key: the same address doesn't carry over between instances.
  const other = fresh.createClientLimiter({ perClient: 1 });
  assert.equal(other(from("203.0.113.77"), start).allowed, true);
});
