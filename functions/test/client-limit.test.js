// The in-memory limit checked before Cloudflare: per client and per warm instance, so one
// source flooding junk requests can't use up the allowance real visitors share.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { test } = require("node:test");
const { clientKey, createClientLimiter, PER_CLIENT, PER_INSTANCE, WINDOW_MS } = require("../client-limit");

// Measured on the live site (6 Dec 2026): through Firebase Hosting, X-Forwarded-For is always
// "<visitor>,<Google proxy>" (no space after the comma), the proxy address varies between
// requests (e.g. 66.249.82.x), and Hosting drops any X-Forwarded-For the visitor sends.
// A direct call to Cloud Run gets "<whatever the caller sent>,<caller>", or just "<caller>".
const PROXY = "66.249.82.200";
const from = ip => ({ headers: { "x-forwarded-for": ip + "," + PROXY } });
const start = Date.UTC(2026, 11, 6, 12);

test("by default each client gets 6 tries and each instance 120 a minute", () => {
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

test("behind Hosting, the client key is the visitor before the proxy, not the proxy", () => {
  assert.equal(clientKey({ headers: { "x-forwarded-for": "203.0.113.5, " + PROXY }, ip: "192.0.2.1" }), "203.0.113.5");
  assert.equal(clientKey({ headers: { "x-forwarded-for": "2001:db8::5, " + PROXY } }), "2001:db8::5");
  // Spaces around entries are trimmed (with or without a space after the comma).
  assert.equal(clientKey({ headers: { "x-forwarded-for": "  203.0.113.6 ,66.249.82.7  " } }), "203.0.113.6");
  // Express's req.get() is used when present (it matches header names in any case).
  const express = { get: name => ({ "x-forwarded-for": "203.0.113.9, " + PROXY })[name.toLowerCase()], headers: {} };
  assert.equal(clientKey(express), "203.0.113.9");
});

test("the measured Hosting layout: the same visitor keeps one key while the proxy address changes", () => {
  // Exactly as seen live: no space after the comma, a different Google proxy on each request.
  for (const proxy of ["66.249.82.1", "66.249.82.77", "66.249.83.140", "2001:4860:4864::1"]) {
    assert.equal(clientKey({ headers: { "x-forwarded-for": "203.0.113.5," + proxy }, ip: proxy }), "203.0.113.5");
    assert.equal(clientKey({ headers: { "x-forwarded-for": "2001:db8::5," + proxy } }), "2001:db8::5");
  }
  // So a changing proxy gives a visitor no extra tries.
  const check = createClientLimiter({ perClient: 3 });
  for (let i = 0; i < 3; i++) {
    assert.equal(check({ headers: { "x-forwarded-for": "203.0.113.5,66.249.82." + (10 + i) } }, start).allowed, true);
  }
  assert.equal(check({ headers: { "x-forwarded-for": "203.0.113.5,66.249.82.99" } }, start).allowed, false);
  assert.equal(check({ headers: { "x-forwarded-for": "203.0.113.5,66.249.83.1" } }, start).allowed, false);
  // ...and visitors who happen to come through the same proxy still get their own allowances.
  assert.equal(check({ headers: { "x-forwarded-for": "198.51.100.7,66.249.82.99" } }, start).allowed, true);
});

test("two visitors behind the same Hosting proxy get separate allowances", () => {
  // Keying on the proxy (the last entry) would give every visitor one shared key, so one
  // visitor's 6 tries would lock out everyone else, over IPv4 and IPv6 alike.
  const check = createClientLimiter();
  for (let i = 0; i < PER_CLIENT; i++) assert.equal(check(from("203.0.113.1"), start).allowed, true);
  assert.equal(check(from("203.0.113.1"), start).allowed, false);
  for (let i = 0; i < PER_CLIENT; i++) assert.equal(check(from("2001:db8::1"), start).allowed, true, "an IPv6 visitor still gets through");
  assert.equal(check(from("198.51.100.7"), start).allowed, true, "another IPv4 visitor still gets through");
});

test("a direct call with a single X-Forwarded-For entry keys on that entry", () => {
  // Calling Cloud Run directly without the header, Google's front end adds the caller as the only entry.
  assert.equal(clientKey({ headers: { "x-forwarded-for": "198.51.100.1" }, ip: "192.0.2.1" }), "198.51.100.1");
  assert.equal(clientKey({ headers: { "x-forwarded-for": " 198.51.100.2 " } }), "198.51.100.2");
  // Empty entries are dropped, so these count as a single entry too.
  assert.equal(clientKey({ headers: { "x-forwarded-for": "198.51.100.3, " }, ip: "192.0.2.1" }), "198.51.100.3");
  assert.equal(clientKey({ headers: { "x-forwarded-for": ", ,198.51.100.4" } }), "198.51.100.4");
});

test("a blank or missing X-Forwarded-For falls back to req.ip, then \"unknown\"", () => {
  assert.equal(clientKey({ headers: {}, ip: "192.0.2.1" }), "192.0.2.1");
  assert.equal(clientKey({ headers: { "x-forwarded-for": "" }, ip: "192.0.2.1" }), "192.0.2.1");
  assert.equal(clientKey({ headers: { "x-forwarded-for": "   " }, ip: "192.0.2.1" }), "192.0.2.1");
  assert.equal(clientKey({ headers: { "x-forwarded-for": " , , " }, ip: "192.0.2.1" }), "192.0.2.1");
  assert.equal(clientKey({ headers: {} }), "unknown");
  assert.equal(clientKey({ headers: { "x-forwarded-for": ", " } }), "unknown");
  assert.equal(clientKey({}), "unknown");
  assert.equal(clientKey({ get: () => undefined }), "unknown");
});

test("fastly-client-ip is ignored: faking it gives no new allowance", () => {
  // An earlier version keyed on fastly-client-ip; it isn't used, so faking it changes nothing.
  assert.equal(clientKey({ headers: { "fastly-client-ip": "203.0.113.5", "x-forwarded-for": "198.51.100.1, " + PROXY } }), "198.51.100.1");
  assert.equal(clientKey({ headers: { "fastly-client-ip": "203.0.113.5" }, ip: "192.0.2.1" }), "192.0.2.1");
  assert.equal(clientKey({ headers: { "fastly-client-ip": "203.0.113.5" } }), "unknown");
  const express = { get: name => ({ "fastly-client-ip": "203.0.113.9" })[name.toLowerCase()], headers: {}, ip: "192.0.2.1" };
  assert.equal(clientKey(express), "192.0.2.1");
  const check = createClientLimiter({ perClient: 2 });
  for (let i = 0; i < 2; i++) assert.equal(check({ headers: { ...from("203.0.113.8").headers, "fastly-client-ip": "10.0.0." + i } }, start).allowed, true);
  assert.equal(check({ headers: { ...from("203.0.113.8").headers, "fastly-client-ip": "10.0.0.99" } }, start).allowed, false);
});

test("a direct call to Cloud Run keys on what the caller sent before its own address", () => {
  // Measured: a direct caller that sends X-Forwarded-For gets "<what it sent>,<caller>".
  assert.equal(clientKey({ headers: { "x-forwarded-for": "198.51.100.40,192.0.2.50" }, ip: "192.0.2.50" }), "198.51.100.40");
  assert.equal(clientKey({ headers: { "x-forwarded-for": "198.51.100.40, 192.0.2.50" } }), "198.51.100.40");
  // Without the header the caller is the only entry, so repeated calls share one allowance.
  const check = createClientLimiter({ perClient: 2, perInstance: 5 });
  for (let i = 0; i < 2; i++) assert.equal(check({ headers: { "x-forwarded-for": "192.0.2.50" } }, start).allowed, true);
  assert.equal(check({ headers: { "x-forwarded-for": "192.0.2.50" } }, start).allowed, false);
  // A direct caller can fake the first entry to get new keys (Hosting visitors can't: it drops
  // their header); the per-instance cap still stops that.
  for (let i = 0; i < 3; i++) assert.equal(check({ headers: { "x-forwarded-for": "10.0.0." + i + ",192.0.2.50" } }, start).allowed, true);
  assert.equal(check({ headers: { "x-forwarded-for": "10.0.0.99,192.0.2.50" } }, start).allowed, false, "per-instance cap reached");
});

test("an extra leading X-Forwarded-For entry before the visitor and proxy gives no new allowance", () => {
  // Hosting drops any X-Forwarded-For the visitor sends, so this layout isn't expected; if it
  // ever appears, the entry before the proxy is still the one used.
  assert.equal(clientKey({ headers: { "x-forwarded-for": "1.2.3.4, 203.0.113.8, " + PROXY } }), "203.0.113.8");
  const check = createClientLimiter({ perClient: 2 });
  assert.equal(check(from("203.0.113.8"), start).allowed, true);
  assert.equal(check({ headers: { "x-forwarded-for": "fake, 203.0.113.8, " + PROXY } }, start).allowed, true);
  assert.equal(check({ headers: { "x-forwarded-for": "10.0.0.2,203.0.113.8," + PROXY } }, start).allowed, false);
  assert.equal(check({ headers: { "x-forwarded-for": "anything, 10.0.0.3 ,  203.0.113.8 , " + PROXY + " " } }, start).allowed, false);
});

test("client keys are capped at 64 characters", () => {
  const long = "a".repeat(64);
  assert.equal(clientKey(from(long + "b".repeat(500))), long);
  assert.equal(clientKey({ headers: { "x-forwarded-for": "x, " + long + "zzz, " + PROXY } }), long);
  assert.equal(clientKey({ headers: { "x-forwarded-for": long + "zzz" } }), long);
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
